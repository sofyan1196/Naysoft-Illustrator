import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#141518] text-[#F3F4F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#1C1D22] border border-[#32353D] rounded-xl p-5 shadow-2xl space-y-3">
            <h2 className="text-sm font-semibold text-red-400">Terjadi Gangguan Antarmuka</h2>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">
              Aplikasi mengalami kesalahan tak terduga. Data lokal Anda tetap aman di penyimpanan browser.
            </p>
            <div className="p-2.5 rounded bg-[#141518] border border-[#2C2F36] text-[11px] font-mono text-[#E5E7EB] break-all max-h-28 overflow-auto">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="px-3 py-1.5 rounded bg-[#2F80ED] hover:bg-[#2563EB] text-white text-xs font-medium transition-colors"
            >
              Muat Ulang Tampilan
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
