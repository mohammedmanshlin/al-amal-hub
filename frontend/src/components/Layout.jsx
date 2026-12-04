import { Link, useLocation } from 'react-router-dom';
import { Building2, Users } from 'lucide-react';

export default function Layout({ children }) {
  const location = useLocation();
  const isCustomersRoute = location.pathname === '/' || location.pathname.startsWith('/customers');

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand">
            <div className="brand-mark">
              <Building2 size={22} />
            </div>
            <div>
              <h1 className="brand-title">نظام حاضنة الأعمال «الأمل»</h1>
              <p className="brand-subtitle">وحدة إدارة العملاء والمستفيدين — Al-Amal Hub</p>
            </div>
          </Link>

          <nav className="topbar-nav">
            <Link to="/" className={`nav-pill ${isCustomersRoute ? 'active' : ''}`}>
              <Users size={16} />
              <span>سجل العملاء</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="main-container">{children}</main>
    </div>
  );
}
