import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Hitilafu isiyotarajiwa imetokea.' };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#0d0d0d] text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#1a1a1a] border border-[#D4AF37]/40 rounded-2xl p-6 text-center space-y-4">
            <h1 className="font-serif-brand text-3xl font-semibold text-[#D4AF37]">
              Hitilafu Imetokea
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed break-words">
              {this.state.message}
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.history.back()}
                className="px-5 py-3 bg-[#242424] hover:bg-[#303030] border border-[#D4AF37] text-[#D4AF37] text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                ← Rudi Nyuma
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-6 py-3 bg-[#D4AF37] hover:bg-[#e1be4e] text-[#0d0d0d] text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                Jaribu Tena
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
