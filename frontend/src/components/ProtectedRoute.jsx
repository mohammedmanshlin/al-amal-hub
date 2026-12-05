import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import api from '../api/axios';

const isValidTokenValue = (val) => {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  return trimmed.length > 0 && trimmed !== 'null' && trimmed !== 'undefined' && trimmed !== 'demo-offline-token';
};

export default function ProtectedRoute() {
  const location = useLocation();
  const token = localStorage.getItem('alamal_token');
  const hasToken = isValidTokenValue(token);

  const [status, setStatus] = useState(hasToken ? 'checking' : 'unauthorized');

  useEffect(() => {
    if (!hasToken) {
      localStorage.removeItem('alamal_token');
      localStorage.removeItem('alamal_user');
      setStatus('unauthorized');
      return;
    }

    let active = true;
    setStatus('checking');

    api
      .get('/auth/me')
      .then((res) => {
        if (!active) return;
        const userData = res.data?.data ?? res.data?.user ?? res.data;
        if (userData && typeof userData === 'object') {
          localStorage.setItem('alamal_user', JSON.stringify(userData));
        }
        setStatus('authorized');
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem('alamal_token');
        localStorage.removeItem('alamal_user');
        setStatus('unauthorized');
      });

    return () => {
      active = false;
    };
  }, [token, hasToken, location.pathname]);

  if (!hasToken || status === 'unauthorized') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (status === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-hub-light dark:bg-hub-dark">
        <div className="w-8 h-8 rounded-full border-4 border-brand-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  return <Outlet />;
}