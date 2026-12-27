import React, { useState } from 'react';
import { AuthLayout } from './AuthLayout';

interface AuthPageProps {
  onNavigate: (path: string) => void;
}

export const ForgotPasswordPage: React.FC<AuthPageProps> = ({
  onNavigate,
}) => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setError(
        'Password recovery backend is not connected in this standalone frontend build.'
      );
    }, 350);
  };

  return (
    <AuthLayout onNavigate={onNavigate}>
      <h2 className="hc-auth__title">Reset your password</h2>
      <p className="hc-auth__intro">
        Enter your email address to receive password reset instructions.
      </p>

      <form className="hc-auth__form" onSubmit={handleSubmit} noValidate>
        <div className="hc-auth__field">
          <label htmlFor="forgot-email" className="hc-auth__label">
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            className="hc-auth__input"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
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
          {loading ? 'Sending…' : 'Send reset link'}
        </button>
      </form>

      <div className="hc-auth__assist">
        <button
          type="button"
          className="hc-auth__link"
          onClick={() => onNavigate('/sign-in')}
        >
          ← Back to sign in
        </button>
      </div>
    </AuthLayout>
  );
};
