import React from 'react';
import { Activity, Home, LayoutDashboard } from 'lucide-react';
import { useRouter } from '../../router/Router';

export const NotFoundView: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <div className="not-found-container aurora-canvas" data-testid="not-found-view">
      <div className="not-found-card aurora-card-glow">
        <div className="not-found-logo">
          <Activity size={36} strokeWidth={2.5} className="accent-pulse" />
        </div>
        <div className="not-found-badge">404 ERROR</div>
        <h1 className="not-found-title">Page Not Found</h1>
        <p className="not-found-desc">
          The requested route does not exist in DeployPulse. You can return to the product landing page or open the application dashboard.
        </p>

        <div className="not-found-actions">
          <button
            type="button"
            className="btn btn-primary aurora-btn"
            onClick={() => navigate('/app')}
          >
            <LayoutDashboard size={16} />
            <span>Open Dashboard</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate('/')}
          >
            <Home size={16} />
            <span>Return to Home</span>
          </button>
        </div>

        <div className="not-found-footer font-mono">
          <span>DeployPulse Telemetry &bull; Zero Hallucinated Routes</span>
        </div>
      </div>
    </div>
  );
};

