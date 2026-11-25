import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { RequireAuth } from './lib/auth';
import { PublicLayout } from './components/PublicLayout';
import { Spinner } from './components/ui';
import Home from './pages/public/Home';
import Login from './pages/public/Login';
import Properties from './pages/public/Properties';
import Privacy, { NotFound } from './pages/public/Privacy';

const PropertyDetail = lazy(() => import('./pages/public/PropertyDetail'));
const Portal = lazy(() => import('./pages/public/Portal'));
const Careers = lazy(() => import('./pages/public/Careers'));
const JobDetail = lazy(() => import('./pages/public/Careers').then((m) => ({ default: m.JobDetail })));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminProperties = lazy(() => import('./pages/admin/Properties'));
const AdminUsers = lazy(() => import('./pages/admin/Users'));
const AdminLeads = lazy(() => import('./pages/admin/Leads'));
const AdminCareers = lazy(() => import('./pages/admin/Careers'));
const Assistant = lazy(() => import('./pages/admin/Assistant'));

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <ScrollManager />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="login" element={<Login />} />
          <Route path="properties" element={<Properties />} />
          <Route
            path="properties/:id"
            element={
              <RequireAuth>
                <PropertyDetail />
              </RequireAuth>
            }
          />
          <Route
            path="portal"
            element={
              <RequireAuth>
                <Portal />
              </RequireAuth>
            }
          />
          <Route path="careers" element={<Careers />} />
          <Route path="careers/:id" element={<JobDetail />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="admin/login" element={<AdminLogin />} />
        <Route
          path="admin"
          element={
            <RequireAuth role="ADMIN">
              <AdminLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="properties" element={<AdminProperties />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="leads" element={<AdminLeads />} />
          <Route path="careers" element={<AdminCareers />} />
          <Route path="assistant" element={<Assistant />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
