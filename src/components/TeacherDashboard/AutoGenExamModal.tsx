import React, { useState } from 'react';
import { Plus, Trash2, Shuffle, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getQuestionImageUrl } from '../../lib/imageUpload';
import { DIFFICULTY_LABELS } from '../../constants/chapters';
import { SUBJECT_PRESETS, GRADES } from '../../constants/subjectPresets';
import { pickRandomByMatrix, assembleExam, MatrixRow, Part } from '../../utils/autoGen';
import { compileExamPdf } from '../../utils/pdfCompiler';
import { Button, Dialog, ThemedSelect } from '../ui';

interface Props {
  questions: any[];
  currentUser?: any;
  onClose: () => void;
}

export const AutoGenExamModal: React.FC<Props> = ({ questions, currentUser, onClose }) => {
  const [title, setTitle] = useState('Đề ngẫu nhiên từ Kho bài tập');
  const [duration, setDuration] = useState(50);
  const [subject, setSubject] = useState('Toán');
  const [grade, setGrade] = useState<number | ''>('');
  const pool = questions.filter(q => (q.subject || 'Toán') === subject && (grade === '' || q.grade === grade));
  const tags = Array.from(new Set(pool.flatMap(q => q.topic_tags || []))).sort();
  const [rows, setRows] = useState<MatrixRow[]>([{ part: 1, tag: '', difficulty: 1, count: 5 }]);
  const [busy, setBusy] = useState(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [doneId, setDoneId] = useState<string | null>(null);

  const available = (r: MatrixRow) =>
    pool.filter(q => (q.part ?? 1) === r.part && (!r.tag || (q.topic_tags || []).includes(r.tag)) && q.difficulty === r.difficulty).length;

  const update = (i: number, patch: Partial<MatrixRow>) =>
    setRows(prev => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const generate = async () => {
    setError(null);
    const picked = pickRandomByMatrix(pool, rows);
    if ('error' in picked) return setError(picked.error);
    if (picked.questions.length === 0) return setError('Ma trận chưa chọn câu nào.');
    if (grade === '') return setError('Vui lòng chọn khối lớp (1 – 12).');
    for (const part of [1, 2, 3]) {
      if (picked.questions.filter(q => (q.part ?? 1) === part).length > 100) return setError('Mỗi phần tối đa 100 câu.');
    }
    const asm = assembleExam(picked.questions);
    const qs = asm.ordered;

    setBusy(true);
    setProgressMsg('Đang khởi tạo đề thi...');

    try {
      const questionImageUrls = qs.map(q => q.content_image_url);
      let compiledPdfUrl: string | null = null;

      // Biên dịch tự động các ảnh câu hỏi thành file PDF A4 chuẩn (Option B - Clean Architecture)
      try {
        const compiled = await compileExamPdf({
          title: title.trim() || 'Đề ngẫu nhiên',
          subject,
          grade: Number(grade),
          durationMinutes: duration,
          questionImageUrls,
          onProgress: (msg) => setProgressMsg(msg),
        });
        compiledPdfUrl = compiled.pdfUrl;
      } catch (pdfErr) {
        console.warn('Không thể tự động xuất PDF, lưu đề dạng ảnh câu hỏi:', pdfErr);
      }

      setProgressMsg('Đang lưu đề thi vào cơ sở dữ liệu...');
      const config = {
        sections: asm.sections,
        question_images: qs.map(q => getQuestionImageUrl(q.content_image_url)),
        source: 'question_bank',
      };

      // Ưu tiên gọi RPC nguyên tử (Atomic Transaction)
      const { data: rpcRes, error: rpcErr } = await supabase.rpc('create_exam_from_bank', {
        p_title: title.trim() || 'Đề ngẫu nhiên',
        p_subject: subject,
        p_grade: Number(grade),
        p_duration_minutes: duration,
        p_pdf_url: compiledPdfUrl,
        p_config: config,
        p_answer_keys: asm.keys,
        p_solutions: asm.solutions,
      });

      if (!rpcErr && rpcRes?.id) {
        setDoneId(rpcRes.short_id || rpcRes.id);
        return;
      }

      // Fallback nếu chưa deploy RPC: Insert trực tiếp với pdf_url đã được nới lỏng nullable
      const { data: exam, error: e1 } = await supabase.from('exams').insert({
        title: title.trim() || 'Đề ngẫu nhiên',
        subject,
        grade: Number(grade),
        teacher_name: currentUser?.full_name || currentUser?.user_metadata?.full_name || '',
        duration_minutes: duration,
        pdf_url: compiledPdfUrl,
        config,
        is_private: false,
      }).select().single();
      if (e1) throw e1;

      const { error: e2 } = await supabase.from('exam_answer_keys').upsert({
        exam_id: exam.id,
        ...asm.keys,
        solutions: asm.solutions,
      });
      if (e2) throw e2;

      setDoneId(exam.short_id || exam.id);
    } catch (e: any) {
      setError(e?.message || 'Không tạo được đề');
    } finally {
      setBusy(false);
      setProgressMsg('');
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="xl"
      title="Tạo đề ngẫu nhiên theo ma trận"
      icon={<Shuffle className="w-5 h-5" />}
      closeDisabled={busy}
      footer={
        doneId ? (
          <Button onClick={onClose} className="w-full">
            Đóng
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              Hủy
            </Button>
            <Button onClick={generate} loading={busy}>
              {busy ? 'Đang xử lý...' : 'Tạo đề'}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4 text-sm">
        {doneId ? (
          <div className="p-4 rounded-2xl -/15 border border-emerald-500/35 text-emerald-700 ">
            <p className="font-semibold">
              Đã tạo đề thi thành công (Mã đề: <span className="font-mono font-bold">{doneId}</span>). Đề đã được ghép file PDF chuẩn để xem và in ấn trong tab "Kho đề thi".
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-[1fr_140px_120px_100px] gap-2.5">
              <label className="col-span-2 sm:col-span-1 text-xs font-semibold text-mutedForeground">
                Tên đề
                <input value={title} onChange={e => setTitle(e.target.value)} className="mt-1 w-full bg-surfaceMuted/60 border border-border rounded-2xl px-3.5 py-2 text-sm font-normal focus:outline-none focus:border-primary focus:bg-surface" />
              </label>
              <div>
                <label className="text-xs font-semibold text-mutedForeground block mb-1">Môn</label>
                <ThemedSelect
                  ariaLabel="Môn"
                  value={subject}
                  onChange={setSubject}
                  options={Object.keys(SUBJECT_PRESETS).map((s) => ({ value: s, label: s }))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-mutedForeground block mb-1">Khối *</label>
                <ThemedSelect
                  ariaLabel="Khối"
                  value={grade === '' ? '' : String(grade)}
                  onChange={(v) => setGrade(v ? Number(v) : '')}
                  placeholder="— Chọn —"
                  options={[
                    { value: '', label: '— Chọn —' },
                    ...GRADES.map((g) => ({ value: String(g), label: `Khối ${g}` })),
                  ]}
                />
              </div>
              <label className="text-xs font-semibold text-mutedForeground">
                Phút
                <input type="number" min={1} value={duration} onChange={e => setDuration(Number(e.target.value) || 1)} className="mt-1 w-full bg-surfaceMuted/60 border border-border rounded-2xl px-3 py-2 text-sm font-normal focus:outline-none focus:border-primary" />
              </label>
            </div>

            <div className="space-y-2.5">
              {rows.map((r, i) => (
                <div key={i} className="grid grid-cols-[105px_1fr_140px_76px_auto] gap-2 items-center">
                  <ThemedSelect
                    size="sm"
                    ariaLabel={`Phần dòng ${i + 1}`}
                    value={String(r.part)}
                    onChange={(v) => update(i, { part: Number(v) as Part })}
                    options={[
                      { value: '1', label: 'Phần I' },
                      { value: '2', label: 'Phần II' },
                      { value: '3', label: 'Phần III' },
                    ]}
                  />
                  <ThemedSelect
                    size="sm"
                    searchable={tags.length > 6}
                    ariaLabel={`Chủ đề dòng ${i + 1}`}
                    value={r.tag}
                    onChange={(v) => update(i, { tag: v })}
                    options={[
                      { value: '', label: 'Mọi #tag' },
                      ...tags.map((c) => ({ value: c, label: `#${c}` })),
                    ]}
                  />
                  <ThemedSelect
                    size="sm"
                    ariaLabel={`Mức độ dòng ${i + 1}`}
                    value={String(r.difficulty)}
                    onChange={(v) => update(i, { difficulty: Number(v) })}
                    options={[1, 2, 3, 4].map((d) => ({ value: String(d), label: DIFFICULTY_LABELS[d] }))}
                  />
                  <input type="number" min={1} max={100} value={r.count} onChange={e => update(i, { count: Math.min(100, Math.max(1, Number(e.target.value) || 1)) })} className="bg-surfaceMuted/60 border border-border rounded-2xl px-2.5 py-2 text-xs text-center font-mono" />
                  <button
                    type="button"
                    onClick={() => setRows(prev => prev.filter((_, idx) => idx !== i))}
                    disabled={rows.length === 1}
                    aria-label="Xóa dòng"
                    className="w-8 h-8 rounded-full hover:bg-rose-500/15 text-rose-500 flex items-center justify-center disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <p className="col-span-5 -mt-1 text-xs text-mutedForeground/80 pl-1">Kho có {available(r)} câu phù hợp</p>
                </div>
              ))}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setRows(prev => [...prev, { part: 1 as Part, tag: '', difficulty: 1, count: 5 }])}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Thêm dòng ma trận
              </Button>
            </div>

            {error && <p className="text-rose-600 dark:text-rose-400 text-xs font-semibold -/15 border border-rose-500/35 rounded-2xl px-3.5 py-2">{error}</p>}
            {busy && progressMsg && (
              <div className="flex items-center gap-2 text-xs text-primary bg-primary-light border border-accent/35 p-3 rounded-2xl">
                <Loader2 className="w-4 h-4 animate-spin text-primary flex-shrink-0" />
                <span>{progressMsg}</span>
              </div>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
};
