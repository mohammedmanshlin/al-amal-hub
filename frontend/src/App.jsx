import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import MainLayout from './layouts/MainLayout';
import { ROUTE_KEYS } from './config/routesMap';

const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const Users = lazy(() => import('./pages/admin/Users'));
const Roles = lazy(() => import('./pages/admin/Roles'));
const Customers = lazy(() => import('./pages/admin/Customers'));
const Subscriptions = lazy(() => import('./pages/admin/Subscriptions'));
const Spaces = lazy(() => import('./pages/admin/Spaces'));
const Bookings = lazy(() => import('./pages/admin/Bookings'));
const Programs = lazy(() => import('./pages/admin/Programs'));
const Billing = lazy(() => import('./pages/admin/Billing'));
const Reports = lazy(() => import('./pages/admin/Reports'));
const AuditLogs = lazy(() => import('./pages/admin/AuditLogs'));
const Settings = lazy(() => import('./pages/admin/Settings'));

function RouteFallback() {
  return (
    <div className="py-16 flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-4 border-brand-500 border-t-transparent animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />

              <Route element={<ProtectedRoute />}>
                <Route path={ROUTE_KEYS.ROOT} element={<MainLayout />}>
                  <Route index element={<Navigate to={ROUTE_KEYS.DASHBOARD} replace />} />
                  <Route path="d84c2b" element={<Dashboard />} />
                  <Route path="u73e91" element={<Users />} />
                  <Route path="r52a08" element={<Roles />} />
                  <Route path="c61b47" element={<Customers />} />
                  <Route path="s39d12" element={<Subscriptions />} />
                  <Route path="m80f64" element={<Spaces />} />
                  <Route path="b27e53" element={<Bookings />} />
                  <Route path="g95c18" element={<Programs />} />
                  <Route path="f48a70" element={<Billing />} />
                  <Route path="t14b89" element={<Reports />} />
                  <Route path="l67d35" element={<AuditLogs />} />
                  <Route path="k03e26" element={<Settings />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ThemeProvider>
    </LanguageProvider>
  );
}