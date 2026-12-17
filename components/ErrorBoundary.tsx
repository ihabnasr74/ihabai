'use client';

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'حصل خطأ غير متوقع في التطبيق.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('IHAB AI ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#060714] text-[#F5F7FF] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl border border-[#8B5CF6]/35 glass-panel p-8 text-center space-y-5 shadow-[0_0_40px_rgba(124,58,237,0.22)]">
            <div className="mx-auto w-12 h-12 rounded-full bg-rose-500/15 border border-rose-400/35 flex items-center justify-center text-rose-300">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold">حصلت مشكلة بسيطة في الواجهة</h1>
              <p className="text-sm text-[#9AA3C2] leading-relaxed">
                متقلقش، بياناتك في أمان. تقدر تعمل إعادة تحميل عشان ترجع تكمل شغلك مع إيهاب.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#A855F7] text-white text-sm font-semibold hover:brightness-110 transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
