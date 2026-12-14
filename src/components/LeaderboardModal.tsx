import React, { useState, useEffect } from 'react';
import { Trophy, Users, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Submission, Exam } from '../types/exam';
import { Badge, Dialog } from './ui';

interface LeaderboardModalProps {
  exam: Exam;
  submissions?: Submission[];
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ exam, submissions = [], onClose }) => {
  const [subList, setSubList] = useState<Submission[]>(submissions);
  const [isLoading, setIsLoading] = useState(submissions.length === 0);

  // Tự động tải danh sách bài nộp từ CSDL nếu danh sách truyền vào rỗng
  useEffect(() => {
    if (exam?.id && submissions.length === 0) {
      setIsLoading(true);
      supabase
        .from('public_leaderboard')
        .select('*')
        .eq('exam_id', exam.id)
        .order('score', { ascending: false })
        .then(({ data }) => {
          if (data) setSubList(data);
          setIsLoading(false);
        });
    } else {
      setSubList(submissions);
      setIsLoading(false);
    }
  }, [exam, submissions]);

  // Sắp xếp theo: Điểm cao nhất -> Ít rời tab nhất -> Nộp sớm nhất
  const sorted = subList
    .filter(s => s.status === 'submitted' && s.score !== null)
    .sort((a, b) => {
      if ((b.score || 0) !== (a.score || 0)) {
        return (b.score || 0) - (a.score || 0);
      }
      if ((a.cheat_count || 0) !== (b.cheat_count || 0)) {
        return (a.cheat_count || 0) - (b.cheat_count || 0);
      }
      return new Date(a.submitted_at || 0).getTime() - new Date(b.submitted_at || 0).getTime();
    });

  const total = sorted.length;

  // Thuật toán: Top 20% thí sinh, tối thiểu 10 người, tối đa 100 người
  let topCount = Math.min(100, Math.max(10, Math.ceil(total * 0.2)));
  if (total < 10) topCount = total;

  const topStudents = sorted.slice(0, topCount);

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title="Bảng vinh danh thí sinh"
      subtitle={`${exam.title} · Top 20% (${topStudents.length}/${total} thí sinh)`}
      icon={<Trophy className="w-5 h-5 text-amber-500" />}
    >
      <div className="space-y-2.5">
        {isLoading ? (
          <div className="h-48 flex flex-col items-center justify-center text-mutedForeground/80 text-xs space-y-2">
            <RefreshCw className="w-6 h-6 animate-spin text-primary" />
            <p>Đang tải bảng xếp hạng...</p>
          </div>
        ) : topStudents.length === 0 ? (
          <div className="h-48 flex flex-col items-center justify-center text-mutedForeground/80 text-xs space-y-2">
            <Users className="w-8 h-8 text-mutedForeground/60" />
            <p>Chưa có thí sinh nào nộp bài thi này để lập bảng xếp hạng.</p>
          </div>
        ) : (
          topStudents.map((sub, idx) => {
            const rank = idx + 1;
            const tone = rank === 1 ? 'warning' : rank === 2 ? 'neutral' : rank === 3 ? 'primary' : 'neutral';
            const itemBg =
              rank === 1
                ? 'bg-amber-500/12 border-amber-500/35'
                : 'bg-surface border-border';

            return (
              <div
                key={sub.id}
                className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${itemBg}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Badge tone={tone} className="font-mono tabular-nums font-bold min-w-[34px] justify-center">
                    #{rank}
                  </Badge>
                  <div className="min-w-0">
                    <span className="font-bold text-sm text-foreground block truncate">{sub.student_name}</span>
                    <div className="flex items-center gap-2 text-[11px] text-mutedForeground">
                      <span>Lớp: <b className="text-mutedForeground">{sub.class_name}</b></span>
                      {sub.school && (
                        <>
                          <span>·</span>
                          <span className="truncate max-w-[160px]">{sub.school}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right space-y-0.5 shrink-0">
                  <div className="text-base font-bold font-mono tabular-nums text-primary">
                    {sub.score} <span className="text-xs font-normal text-mutedForeground/80">/ 10đ</span>
                  </div>
                  {sub.cheat_count === 0 ? (
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">Tập trung 100%</span>
                  ) : (
                    <span className="text-[11px] text-mutedForeground/80">Rời tab: {sub.cheat_count} lần</span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </Dialog>
  );
};
