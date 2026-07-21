import React from "react";
import "./ErrorBoundary.css";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Critical UI Failure:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary-root">
          <div className="error-card">
            <div className="error-icon">⚠️</div>
            <h2>Something went sideways.</h2>
            <p>We've hit a minor turbulence in the interface. Don't worry, your data is safe.</p>
            <button 
              className="refresh-btn" 
              onClick={() => window.location.href = "/"}
            >
              Restart Hubverse
            </button>
          </div>
        </div>
      );
    }

    return this.props.children; 
  }
}

export default ErrorBoundary;
