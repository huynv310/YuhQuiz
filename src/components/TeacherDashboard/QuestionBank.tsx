import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Database, Plus, Shuffle, Trash2, Pencil } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { triggerStorageCleanup } from '../../lib/storageCleanup';
import { getQuestionImageUrl } from '../../lib/imageUpload';
import { DIFFICULTY_LABELS } from '../../constants/chapters';
import { SUBJECT_PRESETS, GRADES } from '../../constants/subjectPresets';
import { SolutionView } from '../SolutionView';
import { EditQuestionModal } from './EditQuestionModal';
import { AutoGenExamModal } from './AutoGenExamModal';
import { Badge, Button, Card, ConfirmDialog, Select, useToast } from '../ui';

const SnipperModal = lazy(() => import('../SnipperModal').then(m => ({ default: m.SnipperModal })));

interface Props {
  currentUser?: any;
}

const formatKey = (q: any) =>
  (q.part ?? 1) === 2
    ? ['a', 'b', 'c', 'd'].map((s, i) => `${s}-${q.correct_key[i] === 'T' ? 'Đ' : 'S'}`).join(' ')
    : q.correct_key;

export const QuestionBank: React.FC<Props> = ({ currentUser }) => {
  const toast = useToast();
  const userId: string | undefined = currentUser?.id;
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tagFilter, setTagFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState(0);
  const [diffFilter, setDiffFilter] = useState(0);
  const [partFilter, setPartFilter] = useState(0);
  const [showSnipper, setShowSnipper] = useState(false);
  const [showAutoGen, setShowAutoGen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('question_bank')
      .select('id, author_id, subject, grade, topic_tags, part, difficulty, content_image_url, correct_key, solution_text, solution_files, practice_enabled')
      .order('created_at', { ascending: false })
      .limit(1000);
    setRows(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const tags = useMemo(() => Array.from(new Set(rows.flatMap(r => r.topic_tags || []))).sort(), [rows]);
  const visible = rows.filter(r =>
    (!tagFilter || (r.topic_tags || []).includes(tagFilter)) && (!subjectFilter || r.subject === subjectFilter) && (!gradeFilter || r.grade === gradeFilter) && (!diffFilter || r.difficulty === diffFilter) && (!partFilter || (r.part ?? 1) === partFilter));

  const order = Object.keys(SUBJECT_PRESETS);
  const groups = useMemo(() => {
    const m = new Map<string, any[]>();
    visible.forEach(q => { const k = q.subject || 'Khác'; m.set(k, [...(m.get(k) || []), q]); });
    return Array.from(m.entries()).sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  }, [visible]);

  const confirmRemove = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    const { error } = await supabase.from('question_bank').delete().eq('id', deleteTargetId);
    setDeleting(false);
    if (error) {
      toast.error('Không xóa được: ' + error.message);
      return;
    }
    triggerStorageCleanup();
    setRows((prev) => prev.filter((r) => r.id !== deleteTargetId));
    setDeleteTargetId(null);
    toast.success('Đã xóa câu hỏi khỏi Kho bài tập.');
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="font-heading text-xl font-bold text-foreground flex items-center gap-2">
          <Database className="w-5 h-5 text-mutedForeground" />
          <span>Kho bài tập</span>
          <span className="text-sm font-mono tabular-nums font-normal text-mutedForeground">({rows.length} câu)</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setShowAutoGen(true)} disabled={rows.length === 0} leftIcon={<Shuffle className="w-4 h-4" />}>
            Tạo đề ngẫu nhiên
          </Button>
          <Button onClick={() => setShowSnipper(true)} disabled={!userId} leftIcon={<Plus className="w-4 h-4" />}>
            Cắt câu hỏi từ PDF
          </Button>
        </div>
      </div>

      <Card padding="sm" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        <Select pill aria-label="Lọc môn" value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)}>
          <option value="">Mọi môn</option>
          {Object.keys(SUBJECT_PRESETS).map(c => <option key={c}>{c}</option>)}
        </Select>
        <Select pill aria-label="Lọc khối" value={gradeFilter} onChange={e => setGradeFilter(Number(e.target.value))}>
          <option value={0}>Mọi khối</option>
          {GRADES.map(g => <option key={g} value={g}>Khối {g}</option>)}
        </Select>
        <Select pill searchable aria-label="Lọc chủ đề" value={tagFilter} onChange={e => setTagFilter(e.target.value)}>
          <option value="">Mọi chủ đề</option>
          {tags.map(c => <option key={c} value={c}>#{c}</option>)}
        </Select>
        <Select pill aria-label="Lọc mức độ" value={diffFilter} onChange={e => setDiffFilter(Number(e.target.value))}>
          <option value={0}>Mọi mức độ</option>
          {[1, 2, 3, 4].map(d => <option key={d} value={d}>{DIFFICULTY_LABELS[d]}</option>)}
        </Select>
        <Select pill aria-label="Lọc phần" value={partFilter} onChange={e => setPartFilter(Number(e.target.value))} containerClassName="col-span-2 sm:col-span-1">
          <option value={0}>Mọi phần</option>
          <option value={1}>Phần I</option>
          <option value={2}>Phần II</option>
          <option value={3}>Phần III</option>
        </Select>
      </Card>

      {loading ? (
        <Card className="p-8 text-center text-mutedForeground text-sm">Đang tải…</Card>
      ) : visible.length === 0 ? (
        <Card className="border-dashed !border-border p-8 text-center space-y-3">
          <p className="text-mutedForeground text-sm">Chưa có câu hỏi nào phù hợp. Bấm &ldquo;Cắt câu hỏi từ PDF&rdquo; để bắt đầu.</p>
          <div className="flex justify-center">
            <Button onClick={() => setShowSnipper(true)} disabled={!userId} leftIcon={<Plus className="w-4 h-4" />}>
              Cắt câu hỏi từ PDF
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.map(([sub, list]) => (
            <section key={sub}>
              <h3 className="flex items-center gap-2 mb-3 font-heading font-bold text-foreground">
                <span>{sub}</span>
                <Badge tone="neutral">{list.length} câu</Badge>
              </h3>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {list.map(q => (
                  <Card key={q.id} padding="sm" className="space-y-2.5">
                    <img src={getQuestionImageUrl(q.content_image_url)} alt="" loading="lazy" className="w-full rounded-2xl border border-border" />
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <Badge tone="success">{q.subject} · Khối {q.grade}</Badge>
                      {(q.topic_tags || []).map((t: string) => <Badge key={t} tone="primary">#{t}</Badge>)}
                      <Badge tone="neutral">{DIFFICULTY_LABELS[q.difficulty]}</Badge>
                      <Badge tone="neutral">Phần {['I', 'II', 'III'][(q.part ?? 1) - 1]}</Badge>
                      <Badge tone="primary">Đáp án {formatKey(q)}</Badge>
                      {q.author_id === userId && (
                        <span className="ml-auto flex items-center gap-1.5">
                          <button type="button" onClick={() => setEditing(q)} aria-label="Sửa câu hỏi" title="Sửa câu hỏi" className="p-1.5 rounded-full hover:bg-primary-light text-primary"><Pencil className="w-4 h-4" /></button>
                          <button type="button" onClick={() => setDeleteTargetId(q.id)} aria-label="Xóa câu hỏi" title="Xóa" className="p-1.5 rounded-full hover:bg-rose-500/15 text-rose-500"><Trash2 className="w-4 h-4" /></button>
                        </span>
                      )}
                    </div>
                    <SolutionView solution={{ text: q.solution_text, files: q.solution_files }} />
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={confirmRemove}
        tone="danger"
        loading={deleting}
        title="Xóa câu hỏi"
        confirmText="Xóa câu hỏi"
        description="Xóa câu hỏi này khỏi Kho bài tập? Các đề thi đã tạo trước đó vẫn giữ nguyên đáp án."
      />

      {showSnipper && userId && (
        <Suspense fallback={null}>
          <SnipperModal userId={userId} tagHints={tags} onClose={() => setShowSnipper(false)} onSaved={load} />
        </Suspense>
      )}
      {editing && userId && (
        <EditQuestionModal question={editing} userId={userId} tagHints={tags} onClose={() => setEditing(null)} onSaved={load} />
      )}
      {showAutoGen && (
        <AutoGenExamModal questions={rows} currentUser={currentUser} onClose={() => setShowAutoGen(false)} />
      )}
    </div>
  );
};
