import React, { useEffect, useState } from 'react';
import { Upload, LifeBuoy } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Exam } from '../../types/exam';
import { Button, Dialog, ThemedSelect, useToast } from '../ui';

interface Props {
  exam: Exam;
  onClose: () => void;
  onDone: () => void;
}

interface Student { id: string; name: string; className: string }
interface Row {
  fileName: string;
  error?: string;
  file?: unknown;
  studentNameInFile?: string;
  classNameInFile?: string;
  studentId: string;
  result?: string;
  fraud?: boolean;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export const RescueImportModal: React.FC<Props> = ({ exam, onClose, onDone }) => {
  const toast = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [lookupCode, setLookupCode] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const loadStudents = async () => {
    // Danh sách phải là THÍ SINH ĐÃ THAM GIA THI đề này (có phiên start_attempt trong
    // submissions, ở mọi trạng thái), KHÔNG phải học sinh trong lớp giáo viên quản lý — đề
    // công khai thì học sinh ngoài lớp vẫn làm được, và họ mới là người cần cứu hộ khi mất mạng.
    const { data: subs } = await supabase
      .from('submissions')
      .select('student_id, student_name, class_name')
      .eq('exam_id', exam.id)
      .in('status', ['in_progress', 'submitted']);
    const seen = new Map<string, Student>();
    (subs || []).forEach((s: any) => {
      if (s.student_id && !seen.has(s.student_id)) {
        seen.set(s.student_id, { id: s.student_id, name: s.student_name || '(không tên)', className: s.class_name || '' });
      }
    });
    setStudents(Array.from(seen.values()));
  };

  useEffect(() => { loadStudents(); }, [exam.id]);

  // Học sinh mất mạng NGAY TỪ ĐẦU thì start_attempt() chưa từng tới được máy chủ — không để
  // lại dấu vết nào trong submissions nên không có trong danh sách trên. Cho giáo viên tra
  // đúng học sinh bằng mã số (hiện trong hồ sơ cá nhân của học sinh) để vẫn chọn được.
  const lookupByCode = async () => {
    if (!lookupCode.trim()) return;
    setLookupBusy(true);
    setLookupError('');
    const { data, error } = await supabase.rpc('teacher_lookup_student_by_code', { p_code: lookupCode.trim() });
    setLookupBusy(false);
    if (error || !data || data.length === 0) {
      setLookupError('Không tìm thấy học sinh với mã này');
      return;
    }
    const found = data[0];
    setStudents(prev => prev.some(s => s.id === found.id) ? prev : [...prev, { id: found.id, name: found.full_name, className: found.school || '' }]);
    setLookupCode('');
  };

  const matchStudent = (name?: string): string => {
    if (!name) return '';
    const hits = students.filter(s => norm(s.name) === norm(name));
    return hits.length === 1 ? hits[0].id : '';
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    const next: Row[] = [];
    for (const f of Array.from(files)) {
      try {
        const j = JSON.parse(await f.text());
        if (j.v !== 2) throw new Error('File không đúng định dạng mã hóa mới — hãy nhờ học sinh xuất lại file');
        if (j.examId && j.examId !== exam.id && j.examId !== (exam as any).short_id) throw new Error('File thuộc đề khác');
        if (typeof j.sessionToken !== 'string' || !UUID_RE.test(j.sessionToken)) throw new Error('Thiếu sessionToken hợp lệ');
        if (!j.iv || !j.ct || !j.mac) throw new Error('File thiếu dữ liệu mã hóa/chữ ký');
        next.push({
          fileName: f.name, file: j, studentNameInFile: j.studentName, classNameInFile: j.className,
          studentId: matchStudent(j.studentName),
        });
      } catch (e: any) {
        next.push({ fileName: f.name, error: e?.message || 'File không hợp lệ', studentId: '' });
      }
    }
    setRows(next);
  };

  const setStudent = (i: number, id: string) =>
    setRows(rs => rs.map((r, k) => (k === i ? { ...r, studentId: id } : r)));

  const importAll = async () => {
    setBusy(true);
    const out: Row[] = [];
    for (const r of rows) {
      if (r.error || !r.studentId || r.result?.startsWith('✓') || r.fraud) { out.push(r); continue; }
      const classNameFromRoster = students.find(s => s.id === r.studentId)?.className;
      // Server tự giải mã + xác minh chữ ký bằng rescue_secret lưu ở submissions — trình duyệt
      // giáo viên không đọc được nội dung thật của file, chỉ chuyển tiếp nguyên vẹn.
      const { data, error } = await supabase.rpc('teacher_import_rescue', {
        p_exam_id: exam.id, p_student_id: r.studentId, p_file: r.file,
        p_class_name: r.classNameInFile || classNameFromRoster || null,
      });
      if (error) { out.push({ ...r, result: `✗ ${error.message}` }); continue; }
      if (data?.status === 'fraud_detected') {
        out.push({ ...r, result: '⚠ Nghi vấn gian lận — 0 điểm (file bị sửa đổi)', fraud: true });
      } else {
        out.push({ ...r, result: `✓ ${data?.score} điểm` });
      }
    }
    setRows(out);
    setBusy(false);
    const importedCount = out.filter(r => r.result?.startsWith('✓')).length;
    if (importedCount > 0) {
      toast.success(`Đã nhập thành công ${importedCount} bài cứu hộ.`);
    }
    if (out.some(r => r.result?.startsWith('✓') || r.fraud)) onDone();
  };

  const ready = rows.filter(r => !r.error && r.studentId && !r.result).length;

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={`Nhập file cứu hộ — ${exam.title}`}
      icon={<LifeBuoy className="w-5 h-5" />}
      closeDisabled={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Đóng
          </Button>
          <Button onClick={importAll} disabled={ready === 0} loading={busy}>
            {busy ? 'Đang nhập…' : `Nhập ${ready} bài`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-mutedForeground">
          Chọn các file <b>.yuhquiz</b> học sinh gửi khi mất mạng. Hệ thống chấm lại bằng đáp án trên máy chủ; chỉ nhập được cho thí sinh đã thật sự bắt đầu làm đề này.
        </p>
        <label className="inline-flex items-center gap-2 px-4 py-2 border border-border bg-surface hover:bg-surfaceMuted rounded-full cursor-pointer text-sm font-semibold text-mutedForeground transition-colors">
          <Upload className="w-4 h-4 text-primary" /> Chọn file…
          <input
            type="file"
            multiple
            accept=".yuhquiz,application/json"
            className="hidden"
            onChange={e => handleFiles(e.target.files)}
          />
        </label>

        <div className="flex items-center gap-2">
          <input
            value={lookupCode}
            onChange={e => { setLookupCode(e.target.value); setLookupError(''); }}
            onKeyDown={e => e.key === 'Enter' && lookupByCode()}
            placeholder="Không thấy học sinh? Nhập mã số HS (VD: HS3F7K2A)…"
            className="flex-1 bg-surfaceMuted/60 border border-border rounded-2xl px-3.5 py-2 text-sm focus:outline-none focus:border-primary focus:bg-surface"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={lookupByCode}
            loading={lookupBusy}
            disabled={!lookupCode.trim()}
          >
            {lookupBusy ? 'Đang tìm…' : 'Tìm'}
          </Button>
        </div>
        {lookupError && <p className="text-xs text-rose-600 dark:text-rose-400">{lookupError}</p>}

        {rows.length > 0 && (
          <div className="rounded-2xl border border-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-mutedForeground bg-surfaceMuted/60 border-b border-border">
                  <th className="py-2 px-3 font-semibold">File</th>
                  <th className="py-2 px-3 font-semibold">Học sinh</th>
                  <th className="py-2 px-3 font-semibold">Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-t border-border/70">
                    <td className="py-2.5 px-3 break-all">
                      <span className="font-medium text-foreground">{r.fileName}</span>
                      <div className="text-xs text-mutedForeground/80">{r.studentNameInFile}</div>
                    </td>
                    <td className="px-3">
                      {r.error ? <span className="text-rose-600 dark:text-rose-400 text-xs">{r.error}</span> : (
                        <ThemedSelect
                          size="sm"
                          searchable={students.length > 8}
                          ariaLabel="Chọn học sinh"
                          value={r.studentId}
                          onChange={(v) => setStudent(i, v)}
                          placeholder="— chọn học sinh —"
                          options={[
                            { value: '', label: '— chọn học sinh —' },
                            ...students.map((s) => ({ value: s.id, label: `${s.name} (${s.className})` })),
                          ]}
                          containerClassName="min-w-[180px] max-w-[240px]"
                        />
                      )}
                    </td>
                    <td className={`px-3 text-xs ${r.result?.startsWith('✓') ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : r.fraud ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-rose-600 dark:text-rose-400'}`}>
                      {r.result}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Dialog>
  );
};
