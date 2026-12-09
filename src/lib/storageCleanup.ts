/**
 * Kích hoạt endpoint server (/api/storage/cleanup) dọn các tệp Storage mồ côi đã được
 * trigger SQL xếp vào hàng đợi. Luôn chạy nền (fire-and-forget) để không chặn UI;
 * nếu mạng rớt hoặc chạy local không có /api thì cron định kỳ sẽ dọn vét sau.
 */
export function triggerStorageCleanup(): void {
  try {
    fetch('/api/storage/cleanup', {
      method: 'POST',
      headers: { 'x-requested-with': 'yuhquiz' },
      keepalive: true,
    }).catch(() => { /* bỏ qua lỗi mạng — đã có cron dự phòng */ });
  } catch { /* noop */ }
}
