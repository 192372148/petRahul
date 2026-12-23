'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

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
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="panel" style={{ textAlign: 'center', padding: 36 }}>
          <AlertTriangle size={32} color="#a13d2c" style={{ marginBottom: 10 }} />
          <h3 style={{ margin: '0 0 8px' }}>Something went wrong</h3>
          <p className="muted" style={{ marginBottom: 16 }}>
            {this.state.message}
          </p>
          <button
            type="button"
            className="primary-btn"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            <RefreshCw size={15} /> Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
