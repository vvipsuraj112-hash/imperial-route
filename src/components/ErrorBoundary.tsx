import React from 'react';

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
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let displayMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          displayMsg = `Data access error (${parsed.operationType || 'read'} on ${parsed.path || 'resource'}): ${parsed.error}`;
        }
      } catch {
        // Keep plain text message
      }

      return (
        <div className="min-h-screen bg-[#0A0A0C] text-[#F5F2EB] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#121216] border border-[#C9A24D]/30 p-8 rounded-lg">
            <p className="text-xs uppercase tracking-[0.2em] text-[#C9A24D] mb-2">
              Imperial Route
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#F5F2EB] mb-3">
              Unable to Complete Request
            </h1>
            <p className="text-sm text-[#B8B3A8] leading-relaxed mb-6">{displayMsg}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#C9A24D] text-[#0A0A0C] text-sm font-semibold rounded-md hover:bg-[#D8B45E] transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
