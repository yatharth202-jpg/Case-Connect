import React from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useParams,
} from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ScrollProvider } from './components/shell/ScrollProvider';
import { CaseFlowProvider } from './context/CaseFlowContext';
import ThreeConstellationBackground from './components/shell/ThreeConstellationBackground';
import LoadingScreen from './components/upload/LoadingScreen';
import Header from './components/shell/Header';
import Footer from './components/shell/Footer';

import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import Cases from './pages/Cases';
import InvestigationDashboard from './pages/InvestigationDashboard';
import CaseDetail from './pages/CaseDetail';
import AuditLog from './pages/AuditLog';

function DeepWorkbenchRoute() {
  const { caseId } = useParams();
  return (
    <div className="min-h-screen flex flex-col relative z-10">
      <Header subtitle={`DEEP WORKBENCH · ${String(caseId || '').toUpperCase()}`} showBack={true} />
      <main className="flex-1">
        <CaseDetail caseId={caseId} />
      </main>
      <Footer />
    </div>
  );
}

function AuditRoute() {
  return (
    <div className="min-h-screen flex flex-col relative z-10">
      <Header subtitle="CRYPTOGRAPHIC AUDIT TRAIL" showBack={true} />
      <main className="flex-1">
        <AuditLog />
      </main>
      <Footer />
    </div>
  );
}

function AppShell() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-surface flex items-center justify-center text-dark-on-surface font-mono text-data-mono">
        <div className="glass-panel rounded-sm px-gutter-xl py-gutter-lg flex items-center gap-3">
          <div className="w-4 h-4 border-2 border-dark-outline border-t-saffron rounded-sm animate-spin" />
          <span className="text-saffron tracking-wider uppercase text-label-mono">
            Validating Officer Session...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-surface text-dark-on-surface flex flex-col font-body tech-grid-bg selection:bg-saffron selection:text-on-saffron relative overflow-x-hidden">
      {/* Live 3D Three.js Animated Constellation Background */}
      <ThreeConstellationBackground />

      {/* Client-Side Router supporting native Browser Back/Forward across all views */}
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/cases" element={<Cases />} />
        <Route path="/cases/:caseId" element={<InvestigationDashboard />} />
        <Route path="/cases/:caseId/deep" element={<DeepWorkbenchRoute />} />
        <Route path="/audit" element={<AuditRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Calm Full-Screen Night Loading Overlay */}
      <LoadingScreen />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollProvider>
          <CaseFlowProvider>
            <AppShell />
          </CaseFlowProvider>
        </ScrollProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
