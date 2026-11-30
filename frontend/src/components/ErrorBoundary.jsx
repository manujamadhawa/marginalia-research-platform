import { Component } from 'react';
import { AlertTriangle, BookOpen } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('Marginalia ErrorBoundary caught:', error, info);
  }

  handleReturn = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-2xl mx-auto my-12 p-8 vellum-card double-rule-border text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#9E3B2E]/12 border border-[#9E3B2E]/40 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-[#9E3B2E]" />
          </div>
          <p className="running-header text-[11px]">Scriptorium Recovery</p>
          <h2 className="font-display text-2xl font-semibold text-[#2B2118]">
            An Ink Blot Interrupted This Folio
          </h2>
          <p className="text-sm text-[#7A6A55] max-w-md mx-auto">
            {this.state.error?.message || 'An unexpected rendering error occurred.'}
          </p>
          <button
            type="button"
            onClick={this.handleReturn}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#2B2118] text-[#F7F0DE] font-display text-sm rounded-sm hover:bg-[#9E3B2E] transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#C9A227]" />
            <span>Return to Scriptorium</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
