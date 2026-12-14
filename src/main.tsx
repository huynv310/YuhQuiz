import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import App from './App';
import './index.css';
import { ToastProvider } from './components/ui';
import { ThemeProvider } from './lib/theme';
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
        <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-foreground font-sans">
          <div className="bg-surface p-8 rounded-[27px] border border-border shadow-card max-w-lg w-full text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="font-heading text-lg font-bold text-foreground">Giao diện gặp sự cố tạm thời</h2>
            <p className="text-sm text-mutedForeground">
              Vui lòng làm mới trang để tiếp tục. Nếu vẫn còn lỗi, hãy liên hệ hỗ trợ.
            </p>
            <button
              onClick={() => {
                localStorage.removeItem('active_exam_session');
                window.location.href = '/';
              }}
              className="btn btn-primary"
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
      <ThemeProvider>
        <ToastProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </ToastProvider>
      </ThemeProvider>
    </GlobalErrorBoundary>
  </React.StrictMode>
);
