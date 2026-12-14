import React from 'react';
import { Clock, Check, Hash, Users, Search } from 'lucide-react';

// Khung trình duyệt giả để trình diễn giao diện theo DNA ForumFlash (bo góc sâu, bảng màu Teal/Mint/Mustard/Coral)
export function BrowserFrame({ url, children }: { url: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[27px] bg-surface border border-border shadow-card overflow-hidden text-foreground">
      <div className="flex items-center gap-2 px-4 py-2.5 bg-surfaceMuted/80 border-b border-border">
        <span className="w-2.5 h-2.5 rounded-full bg-[#EF8585]" />
        <span className="w-2.5 h-2.5 rounded-full bg-[#F6AD29]" />
        <span className="w-2.5 h-2.5 rounded-full bg-[#2AC8BB]" />
        <span className="ml-3 flex-1 max-w-xs text-[11px] font-medium text-mutedForeground bg-surface border border-border rounded-full px-3 py-0.5 truncate">
          {url}
        </span>
      </div>
      {children}
    </div>
  );
}

const Bubble = ({ on, label }: { on?: boolean; label: string }) => (
  <span
    className={`mk-bubble w-7 h-7 rounded-full text-[11px] font-bold flex items-center justify-center border tabular-nums ${
      on
        ? 'bg-[#2AC8BB] border-[#2AC8BB] text-[#072729]'
        : 'bg-surface border-border text-mutedForeground'
    }`}
  >
    {label}
  </span>
);

// 1) Phòng thi: đề bên trái, phiếu trả lời bên phải
export function ExamRoomMock() {
  return (
    <BrowserFrame url="yuhquiz.id.vn/exam/T1A2B3">
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border/70 text-xs">
        <b className="text-foreground font-heading min-w-0 truncate">Đề thi thử Toán 12 · Mã T1A2B3</b>
        <span className="flex items-center gap-1 font-mono tabular-nums font-bold text-[#C83E3E] dark:text-[#EF8585] bg-[#EF8585]/15 px-2.5 py-0.5 rounded-full border border-[#EF8585]/35 shrink-0 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5" />
          38:12
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-5 min-h-[296px]">
        <div className="sm:col-span-3 p-4 bg-surfaceMuted/50 border-b sm:border-b-0 sm:border-r border-border/70 space-y-3">
          <div className="h-3 w-2/3 bg-border rounded-full" />
          <div className="h-3 w-full bg-border/70 rounded-full" />
          <div className="h-3 w-5/6 bg-border/70 rounded-full" />
          <div className="h-28 rounded-[18px] bg-surface border border-border flex items-center justify-center">
            <svg viewBox="0 0 160 80" className="w-40 h-20" aria-hidden="true">
              <path
                d="M5 70 C40 70 40 10 80 10 S120 70 155 70"
                fill="none"
                stroke="#2AC8BB"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <line x1="5" y1="70" x2="155" y2="70" stroke="currentColor" className="text-border" />
            </svg>
          </div>
          <div className="h-3 w-full bg-border/70 rounded-full" />
          <div className="h-3 w-3/4 bg-border/70 rounded-full" />
        </div>
        <div className="sm:col-span-2 p-4 space-y-4">
          <div>
            <p className="text-[11px] font-semibold text-mutedForeground mb-2">Phần I · Câu 1</p>
            <div className="flex gap-2">
              <Bubble label="A" />
              <Bubble label="B" on />
              <Bubble label="C" />
              <Bubble label="D" />
            </div>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-mutedForeground mb-2">Phần II · Câu 1</p>
            {['a', 'b', 'c', 'd'].map((k, i) => (
              <div key={k} className="flex items-center justify-between mb-1.5 text-xs text-mutedForeground">
                <span className="font-bold w-4">{k}</span>
                <span className="flex gap-1.5">
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                      i % 2 === 0
                        ? 'bg-[#2AC8BB] border-[#2AC8BB] text-[#072729]'
                        : 'border-border text-mutedForeground'
                    }`}
                  >
                    Đúng
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                      i % 2 === 1
                        ? 'bg-[#EF8585] border-[#EF8585] text-[#2A0E0E]'
                        : 'border-border text-mutedForeground'
                    }`}
                  >
                    Sai
                  </span>
                </span>
              </div>
            ))}
          </div>
          <div>
            <p className="text-[11px] font-semibold text-mutedForeground mb-2">Phần III · Câu 1</p>
            <div className="border border-border bg-surfaceMuted/50 rounded-2xl px-3 py-1.5 text-sm font-mono tabular-nums text-foreground">
              -1.5
            </div>
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}

// 2) Giáo viên: phổ điểm và phân tích
export function AnalyticsMock() {
  const bars = [62, 38, 81, 24, 55];
  return (
    <BrowserFrame url="yuhquiz.id.vn/teacher/exams/T1A2B3">
      <div className="p-5 min-h-[340px]">
        <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-4 sm:mb-5">
          {[
            ['Điểm TB', '7.42'],
            ['Trung vị', '7.60'],
            ['Đã nộp', '42/45'],
          ].map(([l, v]) => (
            <div key={l} className="rounded-[18px] bg-surfaceMuted/70 border border-border p-3 sm:p-3.5 min-w-0">
              <p className="text-[11px] font-semibold text-mutedForeground whitespace-nowrap truncate">{l}</p>
              <p className="font-heading font-extrabold text-lg sm:text-2xl text-foreground tabular-nums mt-0.5 whitespace-nowrap">{v}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 sm:gap-4">
          <div className="sm:col-span-3 rounded-[18px] border border-border bg-surfaceMuted/40 p-3.5">
            <p className="text-[11px] font-semibold text-mutedForeground mb-1">Phổ điểm</p>
            <svg viewBox="0 0 300 120" className="w-full" aria-hidden="true">
              <path
                className="mk-curve"
                d="M5 110 C60 108 80 95 120 60 S160 8 180 8 S240 100 295 110"
                fill="none"
                stroke="#2AC8BB"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M5 110 C60 108 80 95 120 60 S160 8 180 8 S240 100 295 110 V115 H5Z"
                fill="#2AC8BB"
                opacity="0.14"
              />
            </svg>
          </div>
          <div className="sm:col-span-2 rounded-[18px] border border-border bg-surfaceMuted/40 p-3.5 space-y-2.5">
            <p className="text-[11px] font-semibold text-mutedForeground">Tỉ lệ đúng từng câu</p>
            {bars.map((b, i) => (
              <div key={i} className="flex items-center gap-2 text-[11px] text-mutedForeground tabular-nums">
                <span className="w-5 font-medium">C{i + 1}</span>
                <div className="flex-1 h-2 bg-surfaceMuted rounded-full overflow-hidden">
                  <div
                    className={`mk-bar h-full rounded-full ${b < 40 ? 'bg-[#F6AD29]' : 'bg-[#2AC8BB]'}`}
                    style={{ width: `${b}%` }}
                  />
                </div>
                <span className="w-8 text-right font-semibold text-foreground">{b}%</span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs text-mutedForeground">
          <Users className="w-4 h-4 text-accent" />
          Chấm lại toàn bộ bài khi sửa đáp án, xuất bảng điểm Excel
        </div>
      </div>
    </BrowserFrame>
  );
}

// 3) Luyện tập: lọc theo môn, khối, hashtag
export function PracticeMock() {
  return (
    <BrowserFrame url="yuhquiz.id.vn/practice">
      <div className="p-5 min-h-[340px] space-y-4">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="flex-1 min-w-[140px] flex items-center gap-2 border border-border bg-surfaceMuted/50 rounded-full px-3.5 py-2 text-xs text-mutedForeground whitespace-nowrap truncate">
            <Search className="w-4 h-4 shrink-0" />
            <span className="truncate">Tìm câu hỏi...</span>
          </div>
          {['Toán', 'Lớp 12'].map((c) => (
            <span
              key={c}
              className="px-3.5 py-2 rounded-full bg-primary-light text-primary border border-border text-xs font-bold shrink-0 whitespace-nowrap"
            >
              {c}
            </span>
          ))}
        </div>
        <div className="flex gap-2 text-[11px] font-bold flex-wrap">
          {['#hàm-số', '#tích-phân', '#xác-suất'].map((t) => (
            <span
              key={t}
              className="flex items-center gap-1 px-3 py-1 rounded-full bg-surfaceMuted text-mutedForeground border border-border"
            >
              <Hash className="w-3 h-3 text-accent" />
              {t.slice(1)}
            </span>
          ))}
        </div>
        <div className="rounded-[18px] border border-border bg-surfaceMuted/35 p-4 space-y-3">
          <div className="h-3 w-3/4 bg-border rounded-full" />
          <div className="h-3 w-1/2 bg-border/70 rounded-full" />
          <div className="flex gap-2 pt-1">
            <Bubble label="A" />
            <Bubble label="B" />
            <Bubble label="C" on />
            <Bubble label="D" />
          </div>
        </div>
        <div className="rounded-[18px] bg-[#2AC8BB]/12 border border-[#2AC8BB]/35 p-4 flex items-start gap-3">
          <span className="w-6 h-6 rounded-full bg-[#2AC8BB] text-[#072729] flex items-center justify-center shrink-0">
            <Check className="w-4 h-4" />
          </span>
          <div className="space-y-2 flex-1">
            <p className="text-xs font-bold text-foreground">Chính xác · Đáp án C</p>
            <div className="h-2.5 w-full bg-[#2AC8BB]/25 rounded-full" />
            <div className="h-2.5 w-2/3 bg-[#2AC8BB]/25 rounded-full" />
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
}
