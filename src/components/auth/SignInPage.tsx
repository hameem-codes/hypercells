import React, { useState } from 'react';
import { AuthLayout } from './AuthLayout';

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

export const SignInPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
    setTimeout(() => {
      setLoading(false);
      setError(
        'Authentication backend is not connected in this standalone frontend build. Connect your auth endpoint to sign in.'
      );
    }, 350);
  };

  return (
    <AuthLayout onNavigate={onNavigate}>
      <h2 className="hc-auth__title">Sign in</h2>
      <p className="hc-auth__intro">Access your Hypercells workspace.</p>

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
