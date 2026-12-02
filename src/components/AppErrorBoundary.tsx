import React from 'react';

interface Props {
  children: React.ReactNode;
  onHome?: () => void;
}
export class AppErrorBoundary extends React.Component<Props, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error('Screen rendering failed', error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="p-6 text-center space-y-4 bg-white rounded-xl">
        <p>यह स्क्रीन खुलने में समस्या हुई। कृपया फिर प्रयास करें।</p>
        <button className="px-4 py-2 rounded bg-teal-700 text-white"
          onClick={() => this.setState({ failed: false })}>फिर प्रयास करें</button>
        {this.props.onHome && <button className="px-4 py-2" onClick={this.props.onHome}>होम पर जाएँ</button>}
        <button className="px-4 py-2" onClick={() => window.location.reload()}>ऐप फिर खोलें</button>
      </div>
    );
  }
}
