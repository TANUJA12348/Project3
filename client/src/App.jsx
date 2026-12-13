import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AreaProvider } from './constants/AreaContext.jsx';
import { Layout } from './components/Layout.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { MapPage } from './pages/MapPage.jsx';
import { ReportHazardPage } from './pages/ReportHazardPage.jsx';
import { ReportStatusPage } from './pages/ReportStatusPage.jsx';
import { FindHelpPage } from './pages/FindHelpPage.jsx';
import { AdminLoginPage } from './pages/AdminLoginPage.jsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.jsx';
import { AboutPage } from './pages/AboutPage.jsx';

export function App() {
  return (
    <AreaProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/report" element={<ReportHazardPage />} />
            <Route path="/status" element={<ReportStatusPage />} />
            <Route path="/help" element={<FindHelpPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AreaProvider>
  );
}

export default App;
