import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { api } from '../services/api.js';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.adminLogin(email.trim(), password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="card stack-md" style={{ maxWidth: '460px', margin: '1rem auto' }}>
      <div>
        <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Lock size={22} aria-hidden="true" />
          Coordinator &amp; Moderator Sign-In
        </h1>
        <p className="page-subtitle">
          Restricted to authorised SafeRoute coordinators. All moderation and publishing actions are
          recorded in the audit log.
        </p>
      </div>

      {error && (
        <div className="notice-box danger" role="alert">
          {error}
        </div>
      )}

      <form className="stack-md" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="admin-email" className="form-label">
            Coordinator email
          </label>
          <input
            id="admin-email"
            type="email"
            className="form-control"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="admin-password" className="form-label">
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            className="form-control"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <div className="notice-box form-hint">
        Pilot administrators sign in with credentials provisioned in the server environment or seed
        configuration.
      </div>
    </section>
  );
}
