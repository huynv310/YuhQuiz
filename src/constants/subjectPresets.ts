export interface SubjectPreset {
  name: string;
  duration: number; // Thời gian làm bài chuẩn (phút)
  p1Count: number;  // Số câu Phần I (Trắc nghiệm đơn 4 phương án)
  p1Score: number;  // Tổng điểm Phần I
  p2Count: number;  // Số câu Phần II (Đúng/Sai)
  p2Score: number;  // Tổng điểm Phần II
  p3Count: number;  // Số câu Phần III (Trả lời ngắn)
  p3Score: number;  // Tổng điểm Phần III
  color: string;
  badge: string;
}

// Bảng Preset chuẩn tất cả các môn thi theo Quyết định 764/QĐ-BGDĐT (tương thích Light & Dark Mode)
export const SUBJECT_PRESETS: Record<string, SubjectPreset> = {
  'Toán': {
    name: 'Toán',
    duration: 90,
    p1Count: 12, p1Score: 3.0,
    p2Count: 4,  p2Score: 4.0,
    p3Count: 6,  p3Score: 3.0,
    color: '#2AC8BB',
    badge: 'bg-teal-500/12 text-teal-800 dark:text-teal-300 border-teal-500/35'
  },
  'Vật lí': {
    name: 'Vật lí',
    duration: 50,
    p1Count: 18, p1Score: 4.5,
    p2Count: 4,  p2Score: 4.0,
    p3Count: 6,  p3Score: 1.5,
    color: '#6366F1',
    badge: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/35'
  },
  'Hóa học': {
    name: 'Hóa học',
    duration: 50,
    p1Count: 18, p1Score: 4.5,
    p2Count: 4,  p2Score: 4.0,
    p3Count: 6,  p3Score: 1.5,
    color: '#F6AD29',
    badge: 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/35'
  },
  'Sinh học': {
    name: 'Sinh học',
    duration: 50,
    p1Count: 18, p1Score: 4.5,
    p2Count: 4,  p2Score: 4.0,
    p3Count: 6,  p3Score: 1.5,
    color: '#10B981',
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
  },
  'Địa lí': {
    name: 'Địa lí',
    duration: 50,
    p1Count: 18, p1Score: 4.5,
    p2Count: 4,  p2Score: 4.0,
    p3Count: 6,  p3Score: 1.5,
    color: '#0D9488',
    badge: 'bg-cyan-500/12 text-cyan-800 dark:text-cyan-300 border-cyan-500/35'
  },
  'Lịch sử': {
    name: 'Lịch sử',
    duration: 50,
    p1Count: 24, p1Score: 6.0,
    p2Count: 4,  p2Score: 4.0,
    p3Count: 0,  p3Score: 0.0,
    color: '#EF8585',
    badge: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35'
  },
  'GDKT & Pháp luật': {
    name: 'GDKT & Pháp luật',
    duration: 50,
    p1Count: 24, p1Score: 6.0,
    p2Count: 4,  p2Score: 4.0,
    p3Count: 0,  p3Score: 0.0,
    color: '#EA580C',
    badge: 'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/35'
  },
  'Tin học': {
    name: 'Tin học',
    duration: 50,
    p1Count: 24, p1Score: 6.0,
    p2Count: 4,  p2Score: 4.0,
    p3Count: 0,  p3Score: 0.0,
    color: '#0284C7',
    badge: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/35'
  },
  'Công nghệ': {
    name: 'Công nghệ',
    duration: 50,
    p1Count: 24, p1Score: 6.0,
    p2Count: 4,  p2Score: 4.0,
    p3Count: 0,  p3Score: 0.0,
    color: '#65A30D',
    badge: 'bg-lime-500/12 text-lime-700 dark:text-lime-300 border-lime-500/35'
  },
  'Ngoại ngữ': {
    name: 'Ngoại ngữ',
    duration: 50,
    p1Count: 40, p1Score: 10.0,
    p2Count: 0,  p2Score: 0.0,
    p3Count: 0,  p3Score: 0.0,
    color: '#9333EA',
    badge: 'bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/35'
  },
};

// Giới hạn trần tối đa câu hỏi để chống spam và cạn kiệt bộ nhớ
export const MAX_QUESTION_LIMITS = {
  P1_MAX: 100, // Tối đa 100 câu mỗi phần (trùng ràng buộc DB)
  P2_MAX: 100,
  P3_MAX: 100,
};

export const GRADES = Array.from({ length: 12 }, (_, i) => i + 1);
