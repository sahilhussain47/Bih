import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let readable = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          readable = `Database access error (${parsed.operationType} on ${parsed.path || 'path'}): ${parsed.error}`;
        }
      } catch {
        // Plain string error
      }

      return (
        <div className="min-h-screen ambient-arena-bg text-[#F8FAFC] flex items-center justify-center p-6">
          <div className="surface-card rounded-2xl max-w-md w-full p-7 space-y-5 text-center border-[#EC4899]/40">
            <div className="w-12 h-12 rounded-xl bg-[#EC4899]/10 border border-[#EC4899]/30 text-[#EC4899] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-xl font-bold">Something went wrong</h2>
              <p className="text-xs sm:text-sm text-[#A1A1AA] break-words">{readable}</p>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8B5CF6] text-white text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload BisCasHer</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
