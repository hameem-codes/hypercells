import React, { useEffect, useState } from 'react';
import { HeroSection } from './components/HeroSection';
import { SupportedCapabilities } from './components/SupportedCapabilities';
import { DocumentWorkflow } from './components/DocumentWorkflow';
import { WorkspaceShowcase } from './components/WorkspaceShowcase';
import { AutomationControl } from './components/AutomationControl';
import { IntegrationsSection } from './components/IntegrationsSection';
import { AccountabilitySection } from './components/AccountabilitySection';
import { FinalCTA } from './components/FinalCTA';
import { LandingFooter } from './components/LandingFooter';
import { SignInPage } from './components/auth/SignInPage';
import { SignUpPage } from './components/auth/SignUpPage';
import { ForgotPasswordPage } from './components/auth/ForgotPasswordPage';
import { DashboardPage } from './components/workspace/DashboardPage';
import { UploadDocumentsPage } from './components/workspace/UploadDocumentsPage';
import { DocumentsPage } from './components/workspace/DocumentsPage';
import { ReviewStudioPage } from './components/workspace/ReviewStudioPage';
import { ApprovalsPage } from './components/workspace/ApprovalsPage';
import { DeliveriesPage } from './components/workspace/DeliveriesPage';
import { MappingsPage } from './components/workspace/MappingsPage';
import { IntegrationsPage } from './components/workspace/IntegrationsPage';
import { AuditLogsPage } from './components/workspace/AuditLogsPage';
import { SettingsPage } from './components/workspace/SettingsPage';
import { AccountPage } from './components/workspace/AccountPage';
import { EvaluationLabPage } from './components/workspace/EvaluationLabPage';
import { WorkspaceLayout } from './components/workspace/WorkspaceLayout';
import { AuthProvider, useAuth } from './lib/auth/AuthContext';
import { isWorkspaceRoute } from './lib/auth/helpers';
import { extractDocumentIdFromRoute } from './lib/documents/helpers';

const AppRoutes: React.FC = () => {
  const { status, error, refreshSession } = useAuth();
  const [path, setPath] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (to: string, replace = false) => {
    if (to === window.location.pathname) return;
    if (replace) {
      window.history.replaceState({}, '', to);
    } else {
      window.history.pushState({}, '', to);
    }
    setPath(to);
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (status === 'unauthenticated' && isWorkspaceRoute(path)) {
      navigate('/sign-in', true);
    }
  }, [status, path]);

  if (isWorkspaceRoute(path)) {
    if (status === 'loading') {
      return (
        <div
          className="hc-ws"
          style={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div className="hc-ws-card hc-ws-card__pad" role="status" aria-live="polite">
            <span className="hc-dash-desc">Verifying workspace session…</span>
          </div>
        </div>
      );
    }

    if (status === 'error') {
      return (
        <div
          className="hc-ws"
          style={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <div
            className="hc-ws-card hc-ws-card__pad"
            role="alert"
            style={{ maxWidth: 420, width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <h1 className="hc-ws-card__title">Backend unavailable</h1>
            <p className="hc-dash-desc" style={{ margin: 0 }}>
              {error ?? 'Unable to reach the Hypercells API service.'}
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="hc-ws-primary-btn"
                onClick={() => void refreshSession()}
              >
                Retry
              </button>
              <button
                type="button"
                className="hc-rev-outline-btn"
                onClick={() => navigate('/sign-in')}
              >
                Sign in
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (status === 'unauthenticated') {
      return <SignInPage onNavigate={navigate} />;
    }

    if (path === '/workspace' || path === '/workspace/dashboard') {
      return <DashboardPage onNavigate={navigate} />;
    }
    if (path === '/workspace/upload') {
      return <UploadDocumentsPage onNavigate={navigate} />;
    }
    if (path === '/workspace/documents') {
      return <DocumentsPage onNavigate={navigate} />;
    }
    if (path === '/workspace/documents/review') {
      return <ReviewStudioPage onNavigate={navigate} />;
    }
    const routeDocumentId = extractDocumentIdFromRoute(path);
    if (routeDocumentId) {
      return <ReviewStudioPage onNavigate={navigate} documentId={routeDocumentId} />;
    }
    if (path === '/workspace/approvals') {
      return <ApprovalsPage onNavigate={navigate} />;
    }
    if (path === '/workspace/deliveries') {
      return <DeliveriesPage onNavigate={navigate} />;
    }
    if (path === '/workspace/mappings') {
      return <MappingsPage onNavigate={navigate} />;
    }
    if (path === '/workspace/integrations') {
      return <IntegrationsPage onNavigate={navigate} />;
    }
    if (path === '/workspace/audit-logs') {
      return <AuditLogsPage onNavigate={navigate} />;
    }
    if (path === '/workspace/settings') {
      return <SettingsPage onNavigate={navigate} />;
    }
    if (path === '/workspace/account') {
      return <AccountPage onNavigate={navigate} />;
    }
    if (path === '/workspace/evaluation') {
      return <EvaluationLabPage onNavigate={navigate} />;
    }

    return (
      <WorkspaceLayout activeNav="" breadcrumb="Not found" onNavigate={navigate}>
        <section className="hc-ws-card hc-ws-card__pad">
          <h1 className="hc-dash-title">Page not found</h1>
          <p className="hc-dash-desc" style={{ marginTop: 8 }}>
            This workspace route does not exist or the requested document is unavailable.
          </p>
          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              className="hc-ws-primary-btn"
              onClick={() => navigate('/workspace/dashboard')}
            >
              Return to dashboard
            </button>
          </div>
        </section>
      </WorkspaceLayout>
    );
  }

  if (path === '/sign-in') {
    return <SignInPage onNavigate={navigate} />;
  }
  if (path === '/sign-up') {
    return <SignUpPage onNavigate={navigate} />;
  }
  if (path === '/forgot-password') {
    return <ForgotPasswordPage onNavigate={navigate} />;
  }

  return (
    <main>
      <HeroSection />
      <SupportedCapabilities />
      <DocumentWorkflow />
      <WorkspaceShowcase />
      <AutomationControl />
      <IntegrationsSection />
      <AccountabilitySection />
      <FinalCTA />
      <LandingFooter />
    </main>
  );
};

export const App: React.FC = () => (
  <AuthProvider>
    <AppRoutes />
  </AuthProvider>
);

export default App;
