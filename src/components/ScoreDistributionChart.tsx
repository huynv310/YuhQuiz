import React from 'react';
import { BarChart3, TrendingUp, Award, Users, AlertCircle } from 'lucide-react';
import { Submission } from '../types/exam';

interface ScoreDistributionChartProps {
  submissions: Submission[];
}

export const ScoreDistributionChart: React.FC<ScoreDistributionChartProps> = ({ submissions }) => {
  const validScores = submissions
    .filter(s => s.status === 'submitted')
    .map(s => s.score)
    .filter((sc): sc is number => sc !== null && sc !== undefined);

  if (validScores.length === 0) {
    return (
      <div className="bg-surfaceMuted/60 border border-dashed border-border rounded-2xl p-6 text-center text-mutedForeground/80 text-xs">
        <BarChart3 className="w-8 h-8 mx-auto text-mutedForeground/60 mb-2" />
        <p>Chưa có bài thi nào được chấm để vẽ phổ điểm.</p>
      </div>
    );
  }

  // 1. Phân chia 10 dải điểm: [0-1), [1-2), ... [9-10]
  const bins = Array(10).fill(0);
  validScores.forEach(score => {
    let idx = Math.floor(score);
    if (idx >= 10) idx = 9;
    if (idx < 0) idx = 0;
    bins[idx]++;
  });

  const maxBinCount = Math.max(...bins, 1);

  // 2. Tính các chỉ số thống kê
  const sum = validScores.reduce((a, b) => a + b, 0);
  const mean = (sum / validScores.length).toFixed(2);
  
  const sorted = [...validScores].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = (sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2).toFixed(2);

  const maxScore = Math.max(...validScores).toFixed(2);
  const minScore = Math.min(...validScores).toFixed(2);

  // Độ lệch chuẩn
  const variance = validScores.reduce((a, b) => a + Math.pow(b - parseFloat(mean), 2), 0) / validScores.length;
  const stdDev = Math.sqrt(variance).toFixed(2);

  // Tỷ lệ phân loại
  const excellentCount = validScores.filter(s => s >= 8.0).length;
  const passedCount = validScores.filter(s => s >= 5.0).length;
  const failedCount = validScores.filter(s => s < 5.0).length;

  const width = 500;
  const height = 180;
  const paddingX = 35;
  const paddingY = 25;
  const chartW = width - paddingX * 2;
  const chartH = height - paddingY * 2;
  const barW = chartW / 10;

  // Tính tọa độ đường cong phân chuẩn (Bell Curve Overlay)
  const bellPoints: string[] = [];
  const mu = parseFloat(mean);
  const sigma = Math.max(parseFloat(stdDev), 0.5);

  for (let i = 0; i <= 20; i++) {
    const xVal = (i / 20) * 10;
    // Công thức mật độ phân phối chuẩn Gauss
    const gauss = (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * Math.pow((xVal - mu) / sigma, 2));
    // Chuẩn hóa tỷ lệ chiều cao đường cong
    const scaledH = Math.min(chartH, gauss * 2.5 * chartH);
    const px = paddingX + (xVal / 10) * chartW;
    const py = height - paddingY - scaledH;
    bellPoints.push(`${px.toFixed(1)},${py.toFixed(1)}`);
  }

  return (
    <div className="bg-surface border border-border rounded-3xl p-5 shadow-card space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-border/70">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-2xl bg-primary-light text-primary flex items-center justify-center">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-heading font-bold text-sm text-foreground">Phổ điểm &amp; đường cong phân phối chuẩn</h3>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-xs font-semibold">
          <span className="bg-primary-light text-primary px-2.5 py-0.5 rounded-full border border-accent/35 tabular-nums">
            Sĩ số: {validScores.length} bài thi
          </span>
        </div>
      </div>

      {/* THẺ CHỈ SỐ THỐNG KÊ */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="bg-surfaceMuted/60 p-3 rounded-2xl border border-border text-center">
          <span className="text-[11px] text-mutedForeground block font-medium">Điểm trung bình</span>
          <span className="text-base font-bold font-mono tabular-nums text-primary">{mean}</span>
        </div>

        <div className="bg-surfaceMuted/60 p-3 rounded-2xl border border-border text-center">
          <span className="text-[11px] text-mutedForeground block font-medium">Điểm trung vị</span>
          <span className="text-base font-bold font-mono tabular-nums text-foreground">{median}</span>
        </div>

        <div className="bg-surfaceMuted/60 p-3 rounded-2xl border border-border text-center">
          <span className="text-[11px] text-mutedForeground block font-medium">Cao nhất / Thấp nhất</span>
          <span className="text-base font-bold font-mono tabular-nums text-foreground">{maxScore} / {minScore}</span>
        </div>

        <div className="bg-surfaceMuted/60 p-3 rounded-2xl border border-border text-center">
          <span className="text-[11px] text-mutedForeground block font-medium">Độ lệch chuẩn (σ)</span>
          <span className="text-base font-bold font-mono tabular-nums text-foreground">{stdDev}</span>
        </div>
      </div>

      {/* ĐỒ THỊ HISTOGRAM + ĐƯỜNG CONG HÌNH CHUÔNG (NATIVE SVG) */}
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-xl mx-auto block h-44">
          {/* Trục hoành */}
          <line x1={paddingX} y1={height - paddingY} x2={width - paddingX} y2={height - paddingY} stroke="var(--yq-border)" strokeWidth="1.5" />

          {/* Các cột điểm */}
          {bins.map((count, i) => {
            const barHeight = (count / maxBinCount) * chartH;
            const x = paddingX + i * barW + barW * 0.15;
            const y = height - paddingY - barHeight;
            const w = barW * 0.7;

            return (
              <g key={i} className="group">
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={barHeight}
                  rx="4"
                  fill="#2AC8BB"
                  className="transition-all hover:fill-[#4CC8BB] cursor-pointer opacity-90"
                />
                {/* Số lượng bài thi trên đầu cột */}
                {count > 0 && (
                  <text
                    x={x + w / 2}
                    y={y - 4}
                    textAnchor="middle"
                    fontSize="9"
                    fill="var(--yq-text-primary)"
                    fontWeight="bold"
                  >
                    {count}
                  </text>
                )}
                {/* Nhãn điểm dưới trục */}
                <text
                  x={x + w / 2}
                  y={height - paddingY + 14}
                  textAnchor="middle"
                  fontSize="8.5"
                  fill="var(--yq-text-secondary)"
                  fontWeight="bold"
                >
                  {i}-{i + 1}
                </text>
              </g>
            );
          })}

          {/* Đường cong hình chuông Gauss (Bell curve overlay) */}
          <polyline
            fill="none"
            stroke="#F6AD29"
            strokeWidth="2"
            strokeDasharray="4 2"
            points={bellPoints.join(' ')}
          />
        </svg>
      </div>

      <div className="flex items-center justify-between text-[11px] text-mutedForeground pt-2 border-t border-border/70">
        <div className="flex items-center space-x-3">
          <span className="flex items-center space-x-1">
            <span className="w-2.5 h-2.5 rounded bg-[#2AC8BB] inline-block" />
            <span>Phổ điểm thực tế</span>
          </span>
          <span className="flex items-center space-x-1">
            <span className="w-3 border-t-2 border-dashed border-[#F6AD29] inline-block" />
            <span>Đường cong chuẩn Gauss</span>
          </span>
        </div>

        <div>
          <span>Đạt (≥5đ): <b className="text-emerald-700 dark:text-emerald-300">{((passedCount / validScores.length) * 100).toFixed(0)}%</b></span>
          <span className="mx-2">•</span>
          <span>Giỏi (≥8đ): <b className="text-primary">{((excellentCount / validScores.length) * 100).toFixed(0)}%</b></span>
        </div>
      </div>
    </div>
  );
};
