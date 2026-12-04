import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'حدث خطأ غير متوقع.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#0F2952] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full bg-white border border-[#CBD5E1] rounded-2xl p-6 text-center space-y-4 shadow-xl">
            <h1 className="text-lg font-bold text-[#DC2626]">
              حدث خطأ غير متوقع في المتجر
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              يرجى تحديث الصفحة والمحاولة مرة أخرى. إذا تكررت المشكلة تأكد من اتصال الإنترنت وصلاحيات قاعدة البيانات.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-11 px-6 bg-[#1E3A8A] text-white text-sm font-semibold rounded-lg hover:bg-[#1D4ED8] cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
