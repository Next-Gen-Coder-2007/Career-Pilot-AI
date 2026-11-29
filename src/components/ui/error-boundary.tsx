import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { notify } from '@/lib/feedback';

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
      errorMessage: error.message || 'An unexpected interface error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    notify.error(error, 'Unexpected application error');
    console.error('ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8F9FC] p-6">
          <div className="w-full max-w-md rounded-xl border border-[#E8EAF0] bg-white p-6 text-center shadow-[0_8px_24px_rgba(16,24,40,0.08)]">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#DC2626]/10 text-[#DC2626]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-[#18181B]">
              Something went wrong
            </h2>
            <p className="mt-1.5 text-[13px] text-[#71717A]">{this.state.errorMessage}</p>
            <div className="mt-5 flex justify-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  window.location.assign('/');
                }}
              >
                Go to Dashboard
              </Button>
              <Button size="sm" onClick={() => window.location.reload()}>
                <RefreshCw className="h-3.5 w-3.5" /> Reload Page
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
