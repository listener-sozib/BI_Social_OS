import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Something went wrong.' };
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let displayMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; path?: string };
        if (parsed.error) {
          displayMsg = `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
        }
      } catch {
        // Keep plain message
      }
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F5F5F7] dark:bg-[#0D0D0F] p-6">
          <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.08] dark:border-white/[0.09] p-8 text-center">
            <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-2">
              Unable to load this view
            </h2>
            <p className="text-sm text-[#6E6E73] dark:text-[#98989D] mb-6 break-words">
              {displayMsg}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] text-sm font-medium hover:opacity-90 transition-opacity"
            >
              <RotateCw className="w-4 h-4" />
              Reload workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
