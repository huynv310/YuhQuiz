import React from 'react';

// Biểu tượng edtech (mũ cử nhân phẳng Deep Teal + điểm nhấn Mint), đồng bộ với public/icon.svg
export function LogoMark({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="YuhQuiz">
      <rect width="100" height="100" rx="28" fill="#004646" />
      <path d="M50 24 L88 43 L50 62 L12 43 Z" fill="none" stroke="#FFFFFF" strokeWidth="7" strokeLinejoin="round" />
      <path d="M28 51 V68 C28 78 72 78 72 68 V51" fill="none" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
      <path d="M88 43 V66" fill="none" stroke="#2AC8BB" strokeWidth="6" strokeLinecap="round" />
      <circle cx="88" cy="69" r="5" fill="#2AC8BB" />
    </svg>
  );
}
