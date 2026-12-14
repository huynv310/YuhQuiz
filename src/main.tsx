import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import App from './App';
import './index.css';
import { ToastProvider } from './components/ui';
import { initGlassPointer, initModalBehavior } from './lib/motion';
import { installGlobalErrorReporting, reportError } from './lib/reportError';
initGlassPointer();
initModalBehavior();
installGlobalErrorReporting();

// ERROR BOUNDARY TOÀN CỤC CHỐNG MÀN HÌNH TRẮNG 100%
class GlobalErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: any }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error('Lỗi giao diện bị chặn bởi GlobalErrorBoundary:', error, errorInfo);
    reportError(error?.message || String(error), error?.stack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-slate-900 font-sans">
          <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm max-w-lg w-full text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Giao diện gặp sự cố tạm thời</h2>
            <p className="text-sm text-slate-500">
              Vui lòng làm mới trang để tiếp tục. Nếu vẫn còn lỗi, hãy liên hệ hỗ trợ.
            </p>
            <button
              onClick={() => {
                localStorage.removeItem('active_exam_session');
                window.location.href = '/';
              }}
              className="bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-semibold text-sm transition-colors"
            >
              Về trang chủ an toàn
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <GlobalErrorBoundary>
      <ToastProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ToastProvider>
    </GlobalErrorBoundary>
  </React.StrictMode>
);
