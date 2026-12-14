import React from 'react';
import { Clock, User, Calendar, CheckCircle2, Lock, AlertCircle, Globe } from 'lucide-react';
import { SUBJECT_PRESETS } from '../constants/subjectPresets';
import { Exam } from '../types/exam';

interface ExamCardSelectorProps {
  exams: Exam[];
  selectedId: string;
  onSelect: (examId: string) => void;
}

export const ExamCardSelector: React.FC<ExamCardSelectorProps> = ({
  exams,
  selectedId,
  onSelect,
}) => {
  const now = new Date();

  const formatDateTime = (isoStr?: string | null) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    const time = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    const date = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
    return `${time} ${date}`;
  };

  if (exams.length === 0) {
    return (
      <div className="bg-surfaceMuted/60 border border-dashed border-border rounded-2xl p-8 text-center text-mutedForeground/80 text-xs">
        <p>Hiện chưa có kỳ thi nào được mở công khai trên hệ thống.</p>
        <p className="text-[11px] mt-1 text-mutedForeground/80">Học sinh vui lòng đăng nhập để xem bài tập được giao theo lớp.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
      {exams.map((ex) => {
        const isSelected = selectedId === ex.id;
        const startDate = ex.start_at ? new Date(ex.start_at) : null;
        const endDate = ex.end_at ? new Date(ex.end_at) : null;

        const isNotStarted = startDate ? now < startDate : false;
        const isExpired = endDate ? now > endDate : false;
        const isOpen = !isNotStarted && !isExpired;

        const preset = SUBJECT_PRESETS[ex.subject];
        const badgeColor = preset?.badge || 'bg-surfaceMuted text-mutedForeground border-border';

        let cardStyle = 'bg-[var(--yq-surface-glass)] border-border hover:border-accent cursor-pointer';
        if (!isOpen) {
          cardStyle = 'opacity-60 cursor-not-allowed bg-surfaceMuted/60 border-border';
        } else if (isSelected) {
          cardStyle = 'bg-surface border-primary shadow-md ring-2 ring-primary/60';
        }

        return (
          <button
            type="button"
            key={ex.id}
            disabled={!isOpen}
            onClick={() => isOpen && onSelect(ex.id)}
            className={`w-full p-4 rounded-2xl border text-left transition-all relative block ${cardStyle}`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                <span className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border whitespace-nowrap flex-shrink-0 ${badgeColor}`}>
                  {ex.subject}
                </span>

                {/* GHI RÕ THÔNG TIN PUBLIC HOẶC BÀI TẬP LỚP CHỐNG BỊ BÈ/CHÈN CHỮ */}
                {ex.is_private ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary-light text-primary border border-accent/35 flex items-center space-x-0.5 whitespace-nowrap flex-shrink-0">
                    <Lock className="w-2.5 h-2.5 inline mr-0.5 flex-shrink-0" />
                    <span className="whitespace-nowrap">Bài tập lớp</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/12 text-primary-dark border border-emerald-500/35 flex items-center space-x-0.5 whitespace-nowrap flex-shrink-0">
                    <Globe className="w-2.5 h-2.5 inline mr-0.5 flex-shrink-0" />
                    <span className="whitespace-nowrap">Công khai</span>
                  </span>
                )}
              </div>

              <div className="flex items-center space-x-1 text-xs text-mutedForeground font-mono whitespace-nowrap flex-shrink-0">
                <Clock className="w-3.5 h-3.5 text-mutedForeground/80 flex-shrink-0" />
                <span className="whitespace-nowrap">{ex.duration_minutes} phút</span>
              </div>
            </div>

            <h4 className="font-extrabold text-sm text-foreground leading-snug mb-2">
              {ex.title}
            </h4>

            <div className="flex items-center justify-between text-[11px] text-mutedForeground pt-2.5 border-t border-border/70">
              <div className="flex items-center space-x-1 truncate max-w-[180px]">
                <User className="w-3 h-3 text-mutedForeground/80 flex-shrink-0" />
                <span className="truncate">Giao bởi: <b className="text-mutedForeground">{ex.teacher_name || 'Giáo viên'}</b></span>
              </div>

              <div>
                {isNotStarted ? (
                  <span className="inline-flex items-center space-x-1 text-amber-800 dark:text-amber-300 bg-amber-500/12 px-2 py-0.5 rounded-full font-bold text-[10px] border border-amber-500/35">
                    <Lock className="w-2.5 h-2.5" />
                    <span>Mở: {formatDateTime(ex.start_at)}</span>
                  </span>
                ) : isExpired ? (
                  <span className="inline-flex items-center space-x-1 text-rose-700 dark:text-rose-300 bg-rose-500/12 px-2 py-0.5 rounded-full font-bold text-[10px] border border-rose-500/35">
                    <AlertCircle className="w-2.5 h-2.5" />
                    <span>Đã đóng: {formatDateTime(ex.end_at)}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 text-primary-dark bg-emerald-500/12 px-2 py-0.5 rounded-full font-bold text-[10px] border border-emerald-500/35">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    <span>Đang mở</span>
                  </span>
                )}
              </div>
            </div>

            {isOpen && endDate && (
              <div className="mt-2 text-[10px] text-mutedForeground/80 flex items-center space-x-1 font-medium">
                <Calendar className="w-3 h-3 text-mutedForeground/80" />
                <span>Hạn chót: {formatDateTime(ex.end_at)}</span>
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
};
