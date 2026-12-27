import React, { useState } from 'react';
import { AuthLayout } from './AuthLayout';
import { ApiClientError } from '../../lib/api/client';
import { useAuth } from '../../lib/auth/AuthContext';

interface AuthPageProps {
  onNavigate: (path: string) => void;
}

const EyeIcon = ({ open }: { open: boolean }) =>
  open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2.5 12C4.6 7.5 8 5 12 5C16 5 19.4 7.5 21.5 12C19.4 16.5 16 19 12 19C8 19 4.6 16.5 2.5 12Z" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2.5 12C4.6 7.5 8 5 12 5C16 5 19.4 7.5 21.5 12C19.4 16.5 16 19 12 19C8 19 4.6 16.5 2.5 12Z" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.5" />
      <path d="M4 4L20 20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );

const DEMO_EMAIL = 'demo@hypercells.app';
const DEMO_PASSWORD = 'demo1234';

export const SignInPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid work email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      await login(email.trim(), password);
      onNavigate('/workspace/dashboard');
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 401) {
          setError('Invalid email or password.');
        } else if (err.status === 429) {
          setError('Too many failed login attempts. Please try again shortly.');
        } else if (err.status === 0) {
          setError('Unable to reach the Hypercells API service. Ensure the backend is running.');
        } else {
          setError(err.message);
        }
      } else {
        setError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFillDemo = () => {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  return (
    <AuthLayout onNavigate={onNavigate}>
      <h2 className="hc-auth__title">Sign in</h2>

      <form className="hc-auth__form" onSubmit={handleSubmit} noValidate>
        <div className="hc-auth__field">
          <label htmlFor="signin-email" className="hc-auth__label">
            Email address
          </label>
          <input
            id="signin-email"
            type="email"
            autoComplete="email"
            className="hc-auth__input"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="hc-auth__field">
          <label htmlFor="signin-password" className="hc-auth__label">
            Password
          </label>
          <div className="hc-auth__input-wrap">
            <input
              id="signin-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className="hc-auth__input hc-auth__input--pw"
              placeholder="••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyUp={(e) => setCapsLock(e.getModifierState?.('CapsLock') ?? false)}
              onBlur={() => setCapsLock(false)}
              required
            />
            <button
              type="button"
              className="hc-auth__pw-toggle"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((prev) => !prev)}
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>
          {capsLock && (
            <div className="hc-caps-warn" role="status">
              Caps Lock is on.
            </div>
          )}
        </div>

        <div className="hc-auth__forgot-row">
          <button
            type="button"
            className="hc-auth__link"
            onClick={() => onNavigate('/forgot-password')}
          >
            Forgot password?
          </button>
        </div>

        {error && (
          <div className="hc-auth__error-box" role="alert">
            {error}
          </div>
        )}

        <button
          type="submit"
          className="hc-auth__submit"
          disabled={loading}
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <div className="hc-auth__assist">
        <div
          style={{
            marginBottom: 14,
            padding: '10px 12px',
            borderRadius: 6,
            border: '1px solid #d7e2da',
            backgroundColor: '#f3f7f4',
            fontSize: 12.5,
            lineHeight: 1.5,
            color: '#2d3a32',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span>
            <strong>Local demo:</strong> {DEMO_EMAIL} / {DEMO_PASSWORD}
          </span>
          <button
            type="button"
            className="hc-auth__link"
            onClick={handleFillDemo}
          >
            Auto-fill
          </button>
        </div>
        <div>
          Don&apos;t have an account?{' '}
          <button
            type="button"
            className="hc-auth__link"
            onClick={() => onNavigate('/sign-up')}
          >
            Sign up
          </button>
        </div>
        <div>Need access? Contact your administrator.</div>
      </div>
    </AuthLayout>
  );
};
