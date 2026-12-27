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

export const App: React.FC = () => {
  const [path, setPath] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (to: string) => {
    if (to === window.location.pathname) return;
    window.history.pushState({}, '', to);
    setPath(to);
    window.scrollTo({ top: 0 });
  };

  if (path === '/sign-in') {
    return <SignInPage onNavigate={navigate} />;
  }
  if (path === '/sign-up') {
    return <SignUpPage onNavigate={navigate} />;
  }
  if (path === '/forgot-password') {
    return <ForgotPasswordPage onNavigate={navigate} />;
  }
  if (path === '/workspace/dashboard') {
    return <DashboardPage onNavigate={navigate} />;
  }
  if (path === '/workspace/upload') {
    return <UploadDocumentsPage onNavigate={navigate} />;
  }
  if (path === '/workspace/documents') {
    return <DocumentsPage onNavigate={navigate} />;
  }
  if (
    path === '/workspace/documents/review' ||
    path === '/workspace/documents/INV-2026-001'
  ) {
    return <ReviewStudioPage onNavigate={navigate} />;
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

export default App;
