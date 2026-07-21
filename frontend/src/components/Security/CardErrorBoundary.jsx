import React from "react";

/**
 * CardErrorBoundary
 * 
 * Lightweight error boundary for individual cards/list items (notifications,
 * event cards, attendee rows). Unlike the top-level ErrorBoundary which shows
 * a full-page crash screen, this one silently hides the broken item and logs
 * the error — so a single corrupted notification doesn't take down the entire list.
 *
 * Usage:
 *   <CardErrorBoundary>
 *     <NotificationItem ... />
 *   </CardErrorBoundary>
 */
class CardErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error(
      `[CardErrorBoundary] Component crashed inside "${this.props.label || 'unknown'}":`,
      error,
      errorInfo
    );
  }

  render() {
    if (this.state.hasError) {
      // Render nothing — the broken card disappears silently.
      // For dev visibility, you can uncomment the fallback below:
      // return <div style={{ padding: 8, opacity: 0.4, fontSize: 12 }}>⚠️ Item failed to render</div>;
      return this.props.fallback || null;
    }

    return this.props.children;
  }
}

export default CardErrorBoundary;
