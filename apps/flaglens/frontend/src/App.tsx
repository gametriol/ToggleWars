import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import FlagsPage from './pages/FlagsPage';
import ComparisonPage from './pages/ComparisonPage';
import AuditPage from './pages/AuditPage';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/flags" element={<FlagsPage />} />
        <Route path="/comparison" element={<ComparisonPage />} />
        <Route path="/audit" element={<AuditPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
