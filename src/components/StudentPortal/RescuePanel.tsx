import React, { useCallback, useEffect, useState } from 'react';
import { LifeBuoy, Download, Upload, Send, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { RescueRecord, listRescue, removeRescue, saveRescue, downloadRescue, parseRescueFile } from '../../lib/rescue';
import { Button, Card, ConfirmDialog, useToast } from '../ui';

interface Props {
  currentUser: any;
  submittedTokens: Set<string>;
  examTitleOf: (examId: string) => string | undefined;
  onSubmitted: () => void;
}

/** Bài làm còn nằm trong máy (mất mạng / chưa nộp): nộp lại, xuất file .yuhquiz, nhập file của chính mình. */
export const RescuePanel: React.FC<Props> = ({ currentUser, submittedTokens, examTitleOf, onSubmitted }) => {
  const toast = useToast();
  const [items, setItems] = useState<RescueRecord[]>([]);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RescueRecord | null>(null);

  const refresh = useCallback(() => {
    listRescue().forEach(r => { if (submittedTokens.has(r.sessionToken)) removeRescue(r.sessionToken); });
    setItems(listRescue().filter(r => !submittedTokens.has(r.sessionToken)));
  }, [submittedTokens]);
  useEffect(refresh, [refresh]);

  const resubmit = async (r: RescueRecord) => {
    setBusy(r.sessionToken);
    const { error } = await supabase.rpc('submit_and_grade_exam', {
      p_exam_id: r.examId, p_session_token: r.sessionToken, p_student_name: r.studentName || currentUser?.email || 'Học sinh',
      p_class_name: r.className || '', p_answers: r.answers, p_cheat_count: r.cheatCount, p_total_away_seconds: r.totalAwaySecs,
      p_student_id: currentUser?.id || null, p_school: currentUser?.school || 'THPT', p_telemetry: [],
    });
    setBusy(null);
    if (error) {
      setMsg(m => ({ ...m, [r.sessionToken]: 'Máy chủ từ chối (có thể đã hết giờ). Hãy xuất file .yuhquiz và gửi giáo viên.' }));
      return;
    }
    removeRescue(r.sessionToken);
    refresh();
    toast.success('Đã nộp lại bài làm thành công.');
    onSubmitted();
  };

  const exportFile = async (r: RescueRecord) => {
    setMsg(m => ({ ...m, [r.sessionToken]: '' }));
    try { await downloadRescue(r); }
    catch (e: any) { setMsg(m => ({ ...m, [r.sessionToken]: e?.message || 'Không xuất được file — hãy thử lại.' })); }
  };

  const importFile = async (files: FileList | null) => {
    setNote(null);
    if (!files?.length) return;
    let n = 0;
    for (const f of Array.from(files)) {
      try { saveRescue(await parseRescueFile(f)); n++; }
      catch (e: any) { setNote(`${f.name}: ${e?.message || 'không hợp lệ'}`); }
    }
    if (n) setNote(`Đã nạp ${n} bài. Bấm "Nộp lại" để gửi lên hệ thống.`);
    refresh();
  };

  if (items.length === 0 && !note) return null;

  return (
    <Card padding="md" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-xs text-mutedForeground flex items-center gap-2">
          <LifeBuoy className="w-4 h-4 text-amber-500" /> Bài làm chưa nộp được ({items.length})
        </span>
      </div>
      {note && <p className="text-xs text-mutedForeground">{note}</p>}
      {items.map(r => (
        <div key={r.sessionToken} className="rounded-2xl bg-surfaceMuted/60 border border-border p-3.5 flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[180px]">
            <div className="font-bold text-sm text-foreground">{r.examTitle || examTitleOf(r.examId) || `Đề ${r.examId.slice(0, 8)}`}</div>
            <div className="text-[11px] text-mutedForeground">Lưu lúc {new Date(r.timestamp).toLocaleString('vi-VN')}</div>
            {msg[r.sessionToken] && <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{msg[r.sessionToken]}</div>}
          </div>
          <Button
            size="sm"
            onClick={() => resubmit(r)}
            loading={busy === r.sessionToken}
            leftIcon={<Send className="w-3.5 h-3.5" />}
          >
            {busy === r.sessionToken ? 'Đang nộp…' : 'Nộp lại'}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => exportFile(r)} leftIcon={<Download className="w-3.5 h-3.5" />}>
            Xuất .yuhquiz
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Xóa bản lưu"
            onClick={() => setDeleteTarget(r)}
            className="text-rose-500 hover:bg-rose-500/15"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ))}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          removeRescue(deleteTarget.sessionToken);
          refresh();
          setDeleteTarget(null);
          toast.info('Đã xóa bản lưu trong máy.');
        }}
        tone="danger"
        title="Xóa bản lưu bài làm"
        confirmText="Xóa bản lưu"
        description="Xóa bản lưu trong máy? Thao tác này không thể khôi phục."
      />
    </Card>
  );
};
