import { NavLink, Outlet } from 'react-router-dom';
import { AlertTriangle, Compass, FileSearch, LifeBuoy, MapPin, Shield, ShieldAlert } from 'lucide-react';
import { DEMO_DATA_BANNER, EMERGENCY_DISCLAIMER } from '../constants/demoFallback.js';

export function Layout() {
  return (
    <div className="app-shell">
      <div className="demo-strip" role="note">
        {DEMO_DATA_BANNER}
      </div>

      <header className="site-header">
        <div className="header-inner">
          <NavLink to="/" className="brand-link">
            <Shield size={26} aria-hidden="true" />
            <span>
              SafeRoute
              <span className="brand-sub">Smart Emergency Navigation &amp; Community Response</span>
            </span>
          </NavLink>

          <nav className="nav-links" aria-label="Primary navigation">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Home
            </NavLink>
            <NavLink to="/map" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Compass size={16} aria-hidden="true" />
              Map
            </NavLink>
            <NavLink to="/report" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <ShieldAlert size={16} aria-hidden="true" />
              Report Hazard
            </NavLink>
            <NavLink to="/help" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <LifeBuoy size={16} aria-hidden="true" />
              Find Help
            </NavLink>
            <NavLink to="/status" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <FileSearch size={16} aria-hidden="true" />
              Track Report
            </NavLink>
            <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <MapPin size={16} aria-hidden="true" />
              Moderator
            </NavLink>
          </nav>
        </div>
      </header>

      <div className="disclaimer-banner" role="region" aria-label="Emergency disclaimer">
        <div className="disclaimer-banner-inner">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <span>{EMERGENCY_DISCLAIMER}</span>
        </div>
      </div>

      <main className="main-container">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <strong>SafeRoute Pilot Project</strong> — Informational coordination platform. Not a
            substitute for statutory emergency services.
          </div>
          <div className="footer-links">
            <NavLink to="/about">About, Sources, Privacy &amp; Disclaimer</NavLink>
            <NavLink to="/status">Check Report Status</NavLink>
            <NavLink to="/admin">Moderator Portal</NavLink>
          </div>
        </div>
      </footer>
    </div>
  );
}
