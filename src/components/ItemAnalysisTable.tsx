import React, { useState } from 'react';
import { AlertTriangle, Info, Sparkles } from 'lucide-react';
import { Exam, Submission } from '../types/exam';
import { AttemptMode, computeItemAnalysis } from '../utils/itemAnalysis';

interface ItemAnalysisTableProps {
  exam: Exam;
  submissions: Submission[];
}

function diBadgeClass(di: number | null): string {
  if (di === null) {
    return 'bg-surfaceMuted text-mutedForeground border border-border font-medium';
  }
  if (di < 0) {
    return 'bg-rose-500/20 text-rose-700 dark:text-rose-200 border border-rose-500/40 font-extrabold';
  }
  if (di >= 0.3) {
    return 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-500/40 font-bold';
  }
  return 'bg-surfaceMuted text-foreground border border-border font-medium';
}

function formatDi(di: number | null): string {
  if (di === null) return '—';
  return di > 0 ? `+${di}` : String(di);
}

function rateCardClass(rate: number): string {
  if (rate < 25) {
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35 font-extrabold';
  }
  if (rate < 60) {
    return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35';
  }
  return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35';
}

export const ItemAnalysisTable: React.FC<ItemAnalysisTableProps> = ({ exam, submissions }) => {
  const [attemptMode, setAttemptMode] = useState<AttemptMode>('first');
  const analysis = computeItemAnalysis(exam, submissions, { attemptMode });

  if (analysis.totalStudents === 0) {
    return null;
  }

  const {
    totalStudents,
    totalSubmittedRows,
    hasMultipleAttempts,
    diUnavailableReason,
    p1Stats,
    p2Stats,
    p3Stats,
    hardQuestions,
    negativeDiQuestions,
  } = analysis;

  return (
    <div className="bg-surface border border-border rounded-3xl p-5 shadow-card space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-border/70 flex-wrap gap-2">
        <div>
          <h3 className="font-heading font-bold text-sm text-foreground flex items-center space-x-1.5">
            <span>Ma trận độ khó (Pᵢ) &amp; phân biệt (Dᵢ)</span>
          </h3>
          <p className="text-[11px] text-mutedForeground mt-0.5 tabular-nums">
            Tính trên <b className="text-foreground">{totalStudents}</b> học sinh đại diện
            {hasMultipleAttempts ? ` (lọc từ ${totalSubmittedRows} lượt nộp)` : ''}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-1.5 text-[10px] font-bold">
          {hasMultipleAttempts && (
            <div className="inline-flex items-center bg-surfaceMuted border border-border rounded-full p-0.5 mr-1">
              <button
                type="button"
                onClick={() => setAttemptMode('first')}
                className={`px-2.5 py-0.5 rounded-full transition-colors ${
                  attemptMode === 'first'
                    ? 'bg-primary text-primary-ink'
                    : 'text-mutedForeground hover:text-foreground'
                }`}
              >
                Lượt đầu
              </button>
              <button
                type="button"
                onClick={() => setAttemptMode('best')}
                className={`px-2.5 py-0.5 rounded-full transition-colors ${
                  attemptMode === 'best'
                    ? 'bg-primary text-primary-ink'
                    : 'text-mutedForeground hover:text-foreground'
                }`}
              >
                Điểm cao nhất
              </button>
            </div>
          )}

          <span className="flex items-center space-x-1 text-rose-700 dark:text-rose-300 bg-rose-500/15 px-2.5 py-0.5 rounded-full border border-rose-500/35">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            <span>Pᵢ &lt; 25%: Khó / Sai nhiều</span>
          </span>
          <span className="flex items-center space-x-1 text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-500/35">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Dᵢ ≥ +0.30: Phân loại tốt</span>
          </span>
        </div>
      </div>

      {diUnavailableReason && (
        <div className="p-2.5 bg-surfaceMuted/70 border border-border rounded-2xl flex items-center gap-2 text-[11px] text-mutedForeground">
          <Info className="w-4 h-4 text-primary shrink-0" />
          <span>{diUnavailableReason}</span>
        </div>
      )}

      {/* CẢNH BÁO PHÂN BIỆT ÂM CHO GIÁO VIÊN */}
      {negativeDiQuestions.length > 0 && (
        <div className="p-3 bg-rose-500/15 border border-rose-500/35 rounded-2xl flex items-start space-x-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-extrabold text-rose-700 dark:text-rose-300 block">Cảnh báo độ phân biệt âm (Dᵢ &lt; 0):</span>
            <p className="text-rose-700 dark:text-rose-300 text-[11px] mt-0.5">
              Các câu: <b className="text-rose-800 dark:text-rose-200">{negativeDiQuestions.join(', ')}</b> có nhóm học sinh điểm cao làm sai nhiều hơn nhóm điểm thấp. Thầy/Cô nên kiểm tra lại đề xem có sai sót đáp án hoặc câu hỏi gây hiểu nhầm không!
            </p>
          </div>
        </div>
      )}

      {/* GỢI Ý SƯ PHẠM CHO GIÁO VIÊN */}
      {hardQuestions.length > 0 && (
        <div className="p-3 bg-amber-500/15 border border-amber-500/35 rounded-2xl flex items-start space-x-2.5 text-xs">
          <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-extrabold text-amber-800 dark:text-amber-300 block">Gợi ý ôn tập trên lớp (Pᵢ &lt; 25%):</span>
            <p className="text-amber-800 dark:text-amber-200 text-[11px] mt-0.5">
              Học sinh gặp khó khăn nhiều nhất ở các câu: <b className="text-rose-700 dark:text-rose-300">{hardQuestions.join(', ')}</b>. Thầy/Cô nên ưu tiên giải chi tiết dạng toán này trong tiết sửa bài.
            </p>
          </div>
        </div>
      )}

      {/* BẢNG TỶ LỆ THEO TỪNG PHẦN */}
      <div className="space-y-4 text-xs">
        {p1Stats.length > 0 && (
          <div>
            <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
              <span className="font-bold text-[11px] text-mutedForeground">
                Phần I: Trắc nghiệm 4 lựa chọn (Phân tích phương án nhiễu)
              </span>
              <div className="flex items-center flex-wrap gap-2.5 text-[10px] text-mutedForeground">
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#2AC8BB]" />A</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />B</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#F6AD29]" />C</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#EF8585]" />D</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-border" />Bỏ trống</span>
              </div>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-9 gap-1.5">
              {p1Stats.map((s) => {
                const badge = rateCardClass(s.rate);
                const distractorTitle = `A: ${s.choices.A} | B: ${s.choices.B} | C: ${s.choices.C} | D: ${s.choices.D} | Bỏ trống: ${s.choices.blank}`;

                return (
                  <div
                    key={s.q}
                    title={distractorTitle}
                    className={`p-2 rounded-xl border text-center ${badge} flex flex-col justify-between gap-1`}
                  >
                    <div className="flex items-center justify-between text-[10px] gap-1">
                      <span className="font-bold text-foreground">C{s.q}</span>
                      <span className={`text-[9px] font-mono tabular-nums px-1.5 py-0.2 rounded ${diBadgeClass(s.di)}`}>
                        {formatDi(s.di)}
                      </span>
                    </div>
                    <span className="text-xs font-bold tabular-nums">{s.rate}%</span>
                    <div className="flex h-1.5 w-full rounded-full overflow-hidden bg-border/80">
                      {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                        const count = s.choices[opt] || 0;
                        const pct = totalStudents > 0 ? (count / totalStudents) * 100 : 0;
                        const colors: Record<string, string> = {
                          A: 'bg-[#2AC8BB]',
                          B: 'bg-emerald-500',
                          C: 'bg-[#F6AD29]',
                          D: 'bg-[#EF8585]',
                        };
                        return pct > 0 ? <div key={opt} style={{ width: `${pct}%` }} className={colors[opt]} /> : null;
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {p2Stats.length > 0 && (
          <div>
            <span className="font-bold text-[11px] text-mutedForeground block mb-2">
              Phần II: Đúng / Sai (Pᵢ theo điểm lũy tiến &amp; tỉ lệ đúng từng ý a–d)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {p2Stats.map((s) => {
                const badge = rateCardClass(s.rate);
                return (
                  <div key={s.q} className={`p-3 rounded-2xl border space-y-2 ${badge}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-foreground">Câu {s.q}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold tabular-nums">{s.rate}%</span>
                        <span className={`text-[9px] font-mono tabular-nums px-1.5 py-0.5 rounded ${diBadgeClass(s.di)}`}>
                          {formatDi(s.di)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-mutedForeground tabular-nums">
                      <span>Đúng TB: <b className="text-foreground">{s.avgCorrectItems}/4 ý</b></span>
                      <span>4/4: <b className={s.fullRate < 25 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-300'}>{s.fullRate}%</b></span>
                    </div>
                    <div className="grid grid-cols-4 gap-1 text-[10px] font-mono tabular-nums">
                      {(['a', 'b', 'c', 'd'] as const).map((sub) => (
                        <div
                          key={sub}
                          className="rounded-lg bg-surface/80 border border-border/70 px-1 py-0.5 text-center text-foreground"
                        >
                          <span className="text-mutedForeground">{sub}:</span> {s.subRates[sub]}%
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {p3Stats.length > 0 && (
          <div>
            <span className="font-bold text-[11px] text-mutedForeground block mb-2">Phần III: Trả lời ngắn</span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {p3Stats.map((s) => {
                const badge = rateCardClass(s.rate);
                const title = s.topWrongAnswer
                  ? `Bỏ trống: ${s.blankCount} | Sai phổ biến: "${s.topWrongAnswer.value}" (${s.topWrongAnswer.count} HS)`
                  : `Bỏ trống: ${s.blankCount}`;

                return (
                  <div key={s.q} title={title} className={`p-2 rounded-xl border text-center flex flex-col justify-between gap-1 ${badge}`}>
                    <div className="flex items-center justify-between text-[10px] gap-1">
                      <span className="font-bold text-foreground">C{s.q}</span>
                      <span className={`text-[9px] font-mono tabular-nums px-1.5 py-0.2 rounded ${diBadgeClass(s.di)}`}>
                        {formatDi(s.di)}
                      </span>
                    </div>
                    <span className="text-xs font-bold tabular-nums">{s.rate}%</span>
                    {s.topWrongAnswer && (
                      <span className="text-[9px] text-mutedForeground truncate" title={`Đáp án sai nhiều nhất: ${s.topWrongAnswer.value}`}>
                        Nhầm: {s.topWrongAnswer.value}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
