import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('FinPulse runtime error:', error, info.componentStack);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleRecover = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#000000] text-[#F8FAFC] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-xl border border-[#222222] bg-[#0A0A0A] p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#F43F5E]/15 border border-[#F43F5E]/30 flex items-center justify-center text-[#F43F5E]">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-[#F8FAFC]">
                Workspace Recovery
              </h1>
              <p className="text-xs text-[#94A3B8]">
                A visual panel encountered an unexpected issue.
              </p>
            </div>
          </div>

          <div className="p-3 rounded-lg border border-[#222222] bg-[#000000] text-xs font-mono text-[#94A3B8] break-words">
            {this.state.message}
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleRecover}
              className="flex-1 px-4 py-2 text-xs font-medium rounded-lg border border-[#222222] bg-[#000000] text-[#F8FAFC] hover:bg-[#171717] transition-colors"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 ai-cta inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs rounded-lg"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
