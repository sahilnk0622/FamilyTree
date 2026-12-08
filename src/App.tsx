import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FamilyProvider } from './context/FamilyContext';
import { AppLayout } from './layouts/AppLayout';
import { AddMemberPage } from './pages/AddMemberPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExplorerPage } from './pages/ExplorerPage';
import { FamilyTreePage } from './pages/FamilyTreePage';
import { KnowledgeBasePage } from './pages/KnowledgeBasePage';
import { MembersPage } from './pages/MembersPage';
import { RelationshipsPage } from './pages/RelationshipsPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <FamilyProvider>
        <BrowserRouter>
          <AppLayout>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/members" element={<MembersPage />} />
              <Route path="/add-member" element={<AddMemberPage />} />
              <Route path="/relationships" element={<RelationshipsPage />} />
              <Route path="/explorer" element={<ExplorerPage />} />
              <Route path="/tree" element={<FamilyTreePage />} />
              <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppLayout>
        </BrowserRouter>
      </FamilyProvider>
    </ErrorBoundary>
  );
}
