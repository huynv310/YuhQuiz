import React, { useEffect, useRef, useState } from 'react';
import { Paperclip, FileText, X, ChevronLeft, ChevronRight, Scissors, Layers, Save, Upload } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadQuestionImage, uploadSolutionFile, getQuestionImageUrl, MAX_SOLUTION_FILES, SolutionFile } from '../lib/imageUpload';
import { cropCanvas, stitchVertical } from '../lib/stitch';
import { DIFFICULTY_LABELS } from '../constants/chapters';
import { SUBJECT_PRESETS, GRADES } from '../constants/subjectPresets';
import { parseHashtags } from '../utils/hashtags';
import { Button, ThemedSelect, useToast } from './ui';

interface Props {
  userId: string;
  tagHints?: string[];
  onClose: () => void;
  onSaved: () => void;
}

const RENDER_SCALE = 1.8;

export const SnipperModal: React.FC<Props> = ({ userId, tagHints = [], onClose, onSaved }) => {
  const toast = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfRef = useRef<any>(null);
  const [pageNum, setPageNum] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [stitchMode, setStitchMode] = useState(false);
  const [pieces, setPieces] = useState<HTMLCanvasElement[]>([]);
  const [finalCanvas, setFinalCanvas] = useState<HTMLCanvasElement | null>(null);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [subject, setSubject] = useState('Toán');
  const [grade, setGrade] = useState<number | ''>('');
  const [difficulty, setDifficulty] = useState(1);
  const [part, setPart] = useState<1 | 2 | 3>(1);
  const [correctKey, setCorrectKey] = useState('A');
  const [p2Key, setP2Key] = useState('TTTT');
  const [p3Key, setP3Key] = useState('');
  const [solution, setSolution] = useState('');
  const [solFiles, setSolFiles] = useState<SolutionFile[]>([]);
  const [solBusy, setSolBusy] = useState(false);
  const [practice, setPractice] = useState(true);

  const addSolutionFiles = async (files: File[]) => {
    if (!files.length) return;
    setError(null);
    if (solFiles.length + files.length > MAX_SOLUTION_FILES) return setError(`Tối đa ${MAX_SOLUTION_FILES} tệp lời giải.`);
    setSolBusy(true);
    try {
      const up: SolutionFile[] = [];
      for (const f of files) up.push(await uploadSolutionFile(userId, f));
      setSolFiles(prev => [...prev, ...up.filter(u => !prev.some(p => p.path === u.path))]);
    } catch (e: any) {
      setError(e?.message || 'Không tải được tệp lời giải');
    } finally {
      setSolBusy(false);
    }
  };
  const [tags, setTags] = useState('');

  const renderPage = async (n: number) => {
    const doc = pdfRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;
    const page = await doc.getPage(n);
    const viewport = page.getViewport({ scale: RENDER_SCALE });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;
  };

  // Tải pdf.js theo yêu cầu để không làm nặng bundle chính
  const loadFile = async (file: File) => {
    setError(null);
    setLoading(true);
    try {
      const pdfjs: any = await import('pdfjs-dist');
      const worker: any = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
      pdfRef.current = doc;
      setPageCount(doc.numPages);
      setPieces([]);
      setFinalCanvas(null);
      setPageNum(1);
      await renderPage(1);
    } catch (e: any) {
      setError('Không đọc được PDF: ' + (e?.message || e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pdfRef.current) renderPage(pageNum);
  }, [pageNum]);

  const pos = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: Math.min(Math.max(e.clientX - rect.left, 0), rect.width),
      y: Math.min(Math.max(e.clientY - rect.top, 0), rect.height),
    };
  };

  const onDown = (e: React.PointerEvent) => {
    if (!pdfRef.current) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = pos(e);
    setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = pos(e);
    setDrag({ ...drag, x1: p.x, y1: p.y });
  };
  const onUp = () => {
    if (!drag || !canvasRef.current) return setDrag(null);
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const k = canvas.width / rect.width;
    const x = Math.min(drag.x0, drag.x1) * k;
    const y = Math.min(drag.y0, drag.y1) * k;
    const w = Math.abs(drag.x1 - drag.x0) * k;
    const h = Math.abs(drag.y1 - drag.y0) * k;
    setDrag(null);
    if (w < 20 || h < 20) return; // bỏ qua click lỡ tay
    const piece = cropCanvas(canvas, x, y, w, h);
    if (stitchMode) setPieces(prev => [...prev, piece]);
    else setFinalCanvas(piece);
  };

  const finishStitch = () => {
    if (pieces.length === 0) return;
    setFinalCanvas(stitchVertical(pieces));
    setPieces([]);
    setStitchMode(false);
  };

  const save = async () => {
    setError(null);
    if (!finalCanvas) return setError('Hãy cắt (hoặc ghép) một vùng câu hỏi trước.');
    if (grade === '') return setError('Vui lòng chọn khối lớp (1 – 12).');
    const finalKey = part === 1 ? correctKey : part === 2 ? p2Key : p3Key.trim().replace(',', '.');
    if (part === 3 && !/^-?[0-9]+(\.[0-9]+)?$/.test(finalKey)) return setError('Đáp án phần III phải là số (vd 12 hoặc -1,5).');
    setSaving(true);
    try {
      const path = await uploadQuestionImage(userId, finalCanvas);
      const { error: dbErr } = await supabase.from('question_bank').insert({
        author_id: userId,
        subject,
        grade,
        topic_tags: parseHashtags(tags),
        difficulty,
        part,
        content_image_url: path,
        correct_key: finalKey,
        solution_text: solution.trim() || null,
        solution_files: solFiles,
        practice_enabled: practice,
      });
      if (dbErr) throw dbErr;
      setFinalCanvas(null);
      setSolution('');
      setSolFiles([]);
      toast.success('Đã lưu câu hỏi vào Kho bài tập.');
      onSaved();
    } catch (e: any) {
      setError(e?.message || 'Lỗi lưu câu hỏi');
    } finally {
      setSaving(false);
    }
  };

  const previewUrl = finalCanvas ? finalCanvas.toDataURL('image/webp', 0.6) : null;
  const parsedTags = parseHashtags(tags);
  const addTag = (t: string) => setTags(prev => (parseHashtags(prev).includes(t) ? prev : `${prev.trim()} #${t}`.trim()));

  return (
    <div className="fixed inset-0 z-50 yq-overlay flex items-center justify-center p-2 md:p-4" role="dialog" aria-modal="true" aria-label="Cắt câu hỏi từ PDF">
      <div className="yq-dialog-panel bg-surface border border-border shadow-modal rounded-[27px] w-full max-w-6xl h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/70">
          <h2 className="font-heading font-bold text-base flex items-center gap-2 text-foreground">
            <Scissors className="w-4 h-4 text-primary" /> Cắt câu hỏi từ PDF
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-full bg-surfaceMuted hover:bg-border flex items-center justify-center text-mutedForeground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 grid md:grid-cols-[1fr_340px]">
          {/* Vùng PDF */}
          <div className="min-h-0 flex flex-col border-r border-border/70">
            <div className="flex flex-wrap items-center gap-2 p-2.5 border-b border-border/70 bg-surfaceMuted/60 text-sm">
              <label className="px-3.5 py-1.5 rounded-full bg-primary hover:bg-primary-dark text-primary-ink font-semibold text-xs cursor-pointer flex items-center gap-1.5 transition-colors">
                <Upload className="w-4 h-4" /> Chọn PDF
                <input type="file" accept="application/pdf" className="hidden"
                  onChange={e => e.target.files?.[0] && loadFile(e.target.files[0])} />
              </label>
              {pageCount > 0 && (
                <>
                  <button type="button" disabled={pageNum <= 1} onClick={() => setPageNum(p => p - 1)} className="p-1.5 border border-border bg-surface rounded-full disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
                  <span className="text-xs font-medium text-mutedForeground tabular-nums">Trang {pageNum}/{pageCount}</span>
                  <button type="button" disabled={pageNum >= pageCount} onClick={() => setPageNum(p => p + 1)} className="p-1.5 border border-border bg-surface rounded-full disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
                  <button
                    type="button"
                    onClick={() => setStitchMode(s => !s)}
                    className={`px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1 ${stitchMode ? 'bg-amber-500/15 border-amber-400 text-amber-800 dark:text-amber-300' : 'bg-surface border-border text-mutedForeground'}`}
                  >
                    <Layers className="w-3.5 h-3.5" /> Stitch {stitchMode ? 'BẬT' : 'tắt'}
                  </button>
                  {stitchMode && (
                    <Button size="sm" onClick={finishStitch} disabled={pieces.length === 0}>
                      Ghép {pieces.length} vùng
                    </Button>
                  )}
                </>
              )}
            </div>
            <div className="flex-1 overflow-auto bg-border p-2">
              {loading && <p className="p-4 text-sm">Đang đọc PDF…</p>}
              {!pageCount && !loading && (
                <p className="p-4 text-sm text-mutedForeground">
                  Chọn file PDF, sau đó kéo chuột (hoặc ngón tay) để khoanh vùng một câu hỏi. Câu bị đứt trang: bật
                  Stitch, khoanh vùng cuối trang trước, sang trang sau khoanh tiếp rồi bấm "Ghép".
                </p>
              )}
              <div className="relative touch-none select-none" style={{ display: pageCount ? 'inline-block' : 'none' }}>
                <canvas ref={canvasRef} className="max-w-full h-auto block" />
                <div className="absolute inset-0 cursor-crosshair" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}>
                  {drag && (
                    <div
                      className="absolute border-2 border-emerald-500 bg-emerald-400/20"
                      style={{
                        left: Math.min(drag.x0, drag.x1), top: Math.min(drag.y0, drag.y1),
                        width: Math.abs(drag.x1 - drag.x0), height: Math.abs(drag.y1 - drag.y0),
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="overflow-auto p-4 space-y-3 text-sm">
            {stitchMode && pieces.length > 0 && (
              <p className="text-amber-700 dark:text-amber-300 -/15 border border-amber-500/35 rounded-2xl p-2.5 text-xs">Đã có {pieces.length} vùng chờ ghép.</p>
            )}
            {previewUrl ? (
              <img src={previewUrl} alt="Xem trước câu hỏi" className="w-full border border-border rounded-2xl" />
            ) : (
              <div className="h-24 border-2 border-dashed border-border rounded-2xl flex items-center justify-center text-mutedForeground/80 text-xs">Chưa có vùng cắt</div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-mutedForeground mb-1">Môn</label>
                <ThemedSelect
                  size="sm"
                  ariaLabel="Môn"
                  value={subject}
                  onChange={setSubject}
                  options={Object.keys(SUBJECT_PRESETS).map((s) => ({ value: s, label: s }))}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-mutedForeground mb-1">Khối lớp *</label>
                <ThemedSelect
                  size="sm"
                  ariaLabel="Khối lớp"
                  value={grade === '' ? '' : String(grade)}
                  onChange={(v) => setGrade(v ? Number(v) : '')}
                  placeholder="— Chọn khối —"
                  options={[
                    { value: '', label: '— Chọn khối —' },
                    ...GRADES.map((g) => ({ value: String(g), label: `Khối ${g}` })),
                  ]}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-mutedForeground mb-1">Mức độ</label>
                <ThemedSelect
                  size="sm"
                  ariaLabel="Mức độ"
                  value={String(difficulty)}
                  onChange={(v) => setDifficulty(Number(v))}
                  options={[1, 2, 3, 4].map((d) => ({ value: String(d), label: DIFFICULTY_LABELS[d] }))}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-mutedForeground mb-1">Dạng câu</label>
                <ThemedSelect
                  size="sm"
                  ariaLabel="Dạng câu"
                  value={String(part)}
                  onChange={(v) => setPart(Number(v) as 1 | 2 | 3)}
                  options={[
                    { value: '1', label: 'Phần I · 4 lựa chọn' },
                    { value: '2', label: 'Phần II · Đúng/Sai' },
                    { value: '3', label: 'Phần III · Trả lời ngắn' },
                  ]}
                />
              </div>
            </div>
            <div className="block text-xs font-semibold text-mutedForeground">
              <span className="block mb-1">Đáp án đúng</span>
              {part === 1 && (
                <ThemedSelect
                  size="sm"
                  ariaLabel="Đáp án đúng Phần I"
                  value={correctKey}
                  onChange={setCorrectKey}
                  options={['A', 'B', 'C', 'D'].map((k) => ({ value: k, label: k }))}
                />
              )}
              {part === 2 && (
                <div className="mt-1 grid grid-cols-4 gap-2">
                  {['a', 'b', 'c', 'd'].map((sub, i) => (
                    <div key={sub}>
                      <span className="text-xs text-mutedForeground block mb-1">Ý {sub}</span>
                      <ThemedSelect
                        size="sm"
                        ariaLabel={`Ý ${sub}`}
                        value={p2Key[i]}
                        onChange={(v) => setP2Key(p2Key.slice(0, i) + v + p2Key.slice(i + 1))}
                        options={[
                          { value: 'T', label: 'Đúng' },
                          { value: 'F', label: 'Sai' },
                        ]}
                      />
                    </div>
                  ))}
                </div>
              )}
              {part === 3 && (
                <input value={p3Key} onChange={e => setP3Key(e.target.value)} inputMode="decimal" placeholder="vd: 12 hoặc -1,5" className="mt-1 w-full bg-surfaceMuted/60 border border-border rounded-2xl px-3 py-2 text-sm font-normal" />
              )}
            </div>
            <div className="block text-xs font-semibold text-mutedForeground">
              <label htmlFor="sn-tags">Hashtag chủ đề (vd: #tích-phân #diện-tích)</label>
              <input id="sn-tags" value={tags} onChange={e => setTags(e.target.value)} placeholder="#đạo-hàm #cực-trị" className="mt-1 w-full bg-surfaceMuted/60 border border-border rounded-2xl px-3 py-2 text-sm font-normal" />
              {parsedTags.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{parsedTags.map(t => <span key={t} className="chip chip-primary">#{t}</span>)}</div>}
              {tagHints.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1 items-center text-xs text-mutedForeground">
                  Đã dùng:
                  {tagHints.slice(0, 12).map(t => <button type="button" key={t} onClick={() => addTag(t)} className="chip chip-muted hover:bg-primary-light">#{t}</button>)}
                </div>
              )}
            </div>
            <div className="block">
              <label htmlFor="sn-sol">Lời giải chi tiết</label>
              <textarea id="sn-sol" value={solution} rows={4}
                        onChange={e => setSolution(e.target.value)}
                        onPaste={e => {
                          const imgs = Array.from(e.clipboardData.files).filter(f => f.type.startsWith('image/'));
                          if (imgs.length) { e.preventDefault(); addSolutionFiles(imgs); }
                        }}
                        placeholder="Gõ lời giải, hoặc dán (Ctrl+V) ảnh chụp lời giải vào đây"
                        className="mt-1 w-full bg-surfaceMuted/60 border border-border rounded-2xl px-3 py-2 text-sm font-normal" />
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <label className={`btn btn-secondary !py-1.5 ${solBusy || solFiles.length >= MAX_SOLUTION_FILES ? 'opacity-50 pointer-events-none' : ''}`}>
                  <Paperclip className="w-4 h-4" /> {solBusy ? 'Đang tải…' : 'Đính kèm ảnh / PDF'}
                  <input type="file" multiple accept="image/*,application/pdf" className="hidden"
                         onChange={e => { addSolutionFiles(Array.from(e.target.files || [])); e.target.value = ''; }} />
                </label>
                <span className="text-xs text-mutedForeground">Tối đa {MAX_SOLUTION_FILES} tệp · ảnh tự nén WebP · PDF ≤ 2 MB</span>
              </div>
              {solFiles.length > 0 && (
                <ul className="mt-2 grid grid-cols-2 gap-2">
                  {solFiles.map(f => (
                    <li key={f.path} className="border border-border rounded-2xl p-1.5 bg-surfaceMuted/60 flex items-center gap-2 text-xs">
                      {f.type === 'image'
                        ? <img src={getQuestionImageUrl(f.path)} alt="" className="w-10 h-10 object-cover rounded-xl" />
                        : <FileText className="w-10 h-10 text-rose-500 shrink-0" />}
                      <span className="truncate flex-1" title={f.name}>{f.name}</span>
                      <button type="button" aria-label="Bỏ tệp" onClick={() => setSolFiles(prev => prev.filter(x => x.path !== f.path))} className="text-mutedForeground/80 hover:text-rose-600"><X className="w-4 h-4" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={practice} onChange={e => setPractice(e.target.checked)} />
              Cho phép học sinh luyện tập câu này (kèm đáp án và lời giải sau khi kiểm tra)
            </label>
            {error && <p className="text-rose-600 dark:text-rose-400 text-xs font-medium -/15 border border-rose-500/35 rounded-2xl px-3 py-2">{error}</p>}
            <Button onClick={save} loading={saving} className="w-full" leftIcon={!saving ? <Save className="w-4 h-4" /> : undefined}>
              {saving ? 'Đang lưu…' : 'Lưu vào Kho bài tập'}
            </Button>          </div>
        </div>
      </div>
    </div>
  );
};
