import React, { useState } from 'react';
import { X, Paperclip, FileText } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { triggerStorageCleanup } from '../../lib/storageCleanup';
import { getQuestionImageUrl, uploadSolutionFile, MAX_SOLUTION_FILES, SolutionFile } from '../../lib/imageUpload';
import { SUBJECT_PRESETS, GRADES } from '../../constants/subjectPresets';
import { DIFFICULTY_LABELS } from '../../constants/chapters';
import { parseHashtags } from '../../utils/hashtags';
import { Button, Dialog, ThemedSelect, useToast } from '../ui';

interface Props {
  question: any;
  userId: string;
  tagHints: string[];
  onClose: () => void;
  onSaved: () => void;
}

export const EditQuestionModal: React.FC<Props> = ({ question: q, userId, tagHints, onClose, onSaved }) => {
  const toast = useToast();
  const [subject, setSubject] = useState<string>(q.subject || 'Toán');
  const [grade, setGrade] = useState<number>(q.grade || 12);
  const [tags, setTags] = useState((q.topic_tags || []).map((t: string) => `#${t}`).join(' '));
  const [part, setPart] = useState<number>(q.part ?? 1);
  const [difficulty, setDifficulty] = useState<number>(q.difficulty || 1);
  const [key, setKey] = useState<string>(q.correct_key || '');
  const [solution, setSolution] = useState<string>(q.solution_text || '');
  const [files, setFiles] = useState<SolutionFile[]>(Array.isArray(q.solution_files) ? q.solution_files : []);
  const [practice, setPractice] = useState<boolean>(q.practice_enabled !== false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changePart = (p: number) => { setPart(p); setKey(p === 1 ? 'A' : p === 2 ? 'TTTT' : ''); };
  const parsed = parseHashtags(tags);

  const addFiles = async (list: File[]) => {
    if (!list.length) return;
    setError(null);
    if (files.length + list.length > MAX_SOLUTION_FILES) return setError(`Tối đa ${MAX_SOLUTION_FILES} tệp lời giải.`);
    setBusy(true);
    try {
      const up: SolutionFile[] = [];
      for (const f of list) up.push(await uploadSolutionFile(userId, f));
      setFiles(prev => [...prev, ...up.filter(u => !prev.some(p => p.path === u.path))]);
    } catch (e: any) { setError(e?.message || 'Không tải được tệp'); }
    setBusy(false);
  };

  const save = async () => {
    setError(null);
    const k = part === 1 ? key.toUpperCase() : part === 2 ? key.toUpperCase() : key.trim().replace(',', '.');
    if (part === 1 && !/^[ABCD]$/.test(k)) return setError('Đáp án phần I phải là A, B, C hoặc D.');
    if (part === 2 && !/^[TF]{4}$/.test(k)) return setError('Phần II cần đủ 4 ý Đúng/Sai.');
    if (part === 3 && !k) return setError('Nhập đáp số cho phần III.');
    setBusy(true);
    const { error: err } = await supabase.from('question_bank').update({
      subject, grade, topic_tags: parsed, part, difficulty, correct_key: k,
      solution_text: solution.trim() || null, solution_files: files, practice_enabled: practice,
    }).eq('id', q.id);
    setBusy(false);
    if (err) return setError('Không lưu được: ' + err.message);
    triggerStorageCleanup();
    toast.success('Đã lưu cập nhật câu hỏi.');
    onSaved();
    onClose();
  };

  const p2 = (key.toUpperCase() + 'TTTT').slice(0, 4).split('');

  return (
    <Dialog
      open
      onClose={onClose}
      size="xl"
      title="Sửa câu hỏi"
      closeDisabled={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button onClick={save} loading={busy}>
            {busy ? 'Đang xử lý…' : 'Lưu thay đổi'}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <img src={getQuestionImageUrl(q.content_image_url)} alt="" className="w-full max-h-56 object-contain rounded-2xl border border-border bg-surface" />
        <p className="text-xs text-mutedForeground">Ảnh đề không đổi được (hãy xóa và cắt lại nếu cần). Đề đã tạo từ câu này giữ nguyên đáp án cũ.</p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <div>
            <span className="block text-xs font-medium text-mutedForeground mb-1">Môn</span>
            <ThemedSelect
              size="sm"
              ariaLabel="Môn"
              value={subject}
              onChange={(v) => setSubject(v)}
              options={Object.keys(SUBJECT_PRESETS).map((s) => ({ value: s, label: s }))}
            />
          </div>
          <div>
            <span className="block text-xs font-medium text-mutedForeground mb-1">Khối</span>
            <ThemedSelect
              size="sm"
              ariaLabel="Khối"
              value={String(grade)}
              onChange={(v) => setGrade(Number(v))}
              options={GRADES.map((g) => ({ value: String(g), label: `Khối ${g}` }))}
            />
          </div>
          <div>
            <span className="block text-xs font-medium text-mutedForeground mb-1">Dạng câu</span>
            <ThemedSelect
              size="sm"
              ariaLabel="Dạng câu"
              value={String(part)}
              onChange={(v) => changePart(Number(v))}
              options={[
                { value: '1', label: 'Phần I' },
                { value: '2', label: 'Phần II' },
                { value: '3', label: 'Phần III' },
              ]}
            />
          </div>
          <div>
            <span className="block text-xs font-medium text-mutedForeground mb-1">Mức độ</span>
            <ThemedSelect
              size="sm"
              ariaLabel="Mức độ"
              value={String(difficulty)}
              onChange={(v) => setDifficulty(Number(v))}
              options={[1, 2, 3, 4].map((d) => ({ value: String(d), label: DIFFICULTY_LABELS[d] }))}
            />
          </div>
        </div>

        <div>
          <label htmlFor="eq-tags">Hashtag chủ đề</label>
          <input id="eq-tags" className="field mt-1" value={tags} onChange={e => setTags(e.target.value)} placeholder="#đạo-hàm #cực-trị" />
          <div className="mt-1.5 flex flex-wrap gap-1 items-center text-xs">
            {parsed.map(t => <span key={t} className="chip chip-primary">#{t}</span>)}
            {tagHints.filter(t => !parsed.includes(t)).slice(0, 10).map(t =>
              <button type="button" key={t} onClick={() => setTags((p: string) => `${p.trim()} #${t}`)} className="chip chip-muted">+#{t}</button>)}
          </div>
        </div>

        <div>
          <span className="font-semibold">Đáp án đúng</span>
          <div className="mt-1">
            {part === 1 && (
              <div className="flex gap-2">{['A', 'B', 'C', 'D'].map(o =>
                <button type="button" key={o} onClick={() => setKey(o)} className={`w-10 h-10 rounded-full border font-bold ${key.toUpperCase() === o ? 'bg-primary text-primary-ink border-primary' : 'bg-[var(--yq-surface-glass)]'}`}>{o}</button>)}</div>
            )}
            {part === 2 && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">{['a', 'b', 'c', 'd'].map((s, i) => (
                <div key={s} className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-mutedForeground shrink-0">{s})</span>
                  <ThemedSelect
                    size="sm"
                    ariaLabel={`Ý ${s}`}
                    value={p2[i]}
                    onChange={(v) => { const n = [...p2]; n[i] = v; setKey(n.join('')); }}
                    options={[
                      { value: 'T', label: 'Đúng' },
                      { value: 'F', label: 'Sai' },
                    ]}
                    containerClassName="flex-1"
                  />
                </div>))}</div>
            )}
            {part === 3 && <input className="field max-w-[220px] font-mono" value={key} onChange={e => setKey(e.target.value)} placeholder="vd: -1.5" />}
          </div>
        </div>

        <div>
          <label htmlFor="eq-sol">Lời giải chi tiết</label>
          <textarea id="eq-sol" rows={4} className="field mt-1" value={solution} onChange={e => setSolution(e.target.value)} />
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <label className={`btn btn-secondary !py-1.5 ${busy || files.length >= MAX_SOLUTION_FILES ? 'opacity-50 pointer-events-none' : ''}`}>
              <Paperclip className="w-4 h-4" /> Đính kèm ảnh / PDF
              <input type="file" multiple accept="image/*,application/pdf" className="hidden" onChange={e => { addFiles(Array.from(e.target.files || [])); e.target.value = ''; }} />
            </label>
            {files.map(f => (
              <span key={f.path} className="chip chip-muted">
                {f.type === 'pdf' ? <FileText className="w-3.5 h-3.5" /> : null}{f.name}
                <button type="button" aria-label="Bỏ tệp" onClick={() => setFiles(p => p.filter(x => x.path !== f.path))}><X className="w-3.5 h-3.5" /></button>
              </span>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2">
          <input type="checkbox" checked={practice} onChange={e => setPractice(e.target.checked)} /> Cho phép học sinh luyện tập câu này
        </label>

        {error && <div role="alert" className="text-rose-600 dark:text-rose-400 text-xs font-medium bg-rose-500/15 border border-rose-500/35 rounded-2xl px-3.5 py-2">{error}</div>}
      </div>
    </Dialog>
  );
};
