import React, { useState } from 'react';
import { AuthLayout } from './AuthLayout';

interface AuthPageProps {
  onNavigate: (path: string) => void;
}

export const SignUpPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const checks = {
    len: password.length >= 8,
    upper: /[A-Z]/.test(password),
    num: /\d/.test(password),
    sym: /[^A-Za-z0-9]/.test(password),
  };
  const strengthScore = Object.values(checks).filter(Boolean).length;
  const strengthLabel =
    strengthScore === 0
      ? 'Enter a password'
      : strengthScore <= 1
      ? 'Weak'
      : strengthScore === 2
      ? 'Fair'
      : strengthScore === 3
      ? 'Good'
      : 'Strong';
  const strengthColor =
    strengthScore <= 1 ? '#B45D5D' : strengthScore === 2 ? '#C7A15B' : '#38634E';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid work email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setError(
        'Registration backend is not connected in this standalone frontend build. Connect your auth endpoint to create accounts.'
      );
    }, 350);
  };

  return (
    <AuthLayout onNavigate={onNavigate}>
      <h2 className="hc-auth__title">Create your account</h2>
      <p className="hc-auth__intro">Get started with your Hypercells workspace.</p>

      <form className="hc-auth__form" onSubmit={handleSubmit} noValidate>
        <div className="hc-auth__field">
          <label htmlFor="signup-name" className="hc-auth__label">
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            className="hc-auth__input"
            placeholder="Your full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="hc-auth__field">
          <label htmlFor="signup-email" className="hc-auth__label">
            Work email address
          </label>
          <input
            id="signup-email"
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
          <label htmlFor="signup-password" className="hc-auth__label">
            Password
          </label>
          <input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            className="hc-auth__input"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {password.length > 0 && (
            <div className="hc-pw-strength" aria-live="polite">
              <div className="hc-pw-strength__bars">
                {[1, 2, 3, 4].map((lvl) => (
                  <span
                    key={lvl}
                    className="hc-pw-strength__bar"
                    style={
                      strengthScore >= lvl ? { backgroundColor: strengthColor } : undefined
                    }
                  />
                ))}
              </div>
              <span className="hc-pw-strength__label">Strength: {strengthLabel}</span>
              <ul className="hc-pw-checklist">
                <li className={checks.len ? 'hc-pw-checklist__ok' : undefined}>
                  {checks.len ? '✓' : '○'} 8+ characters
                </li>
                <li className={checks.upper ? 'hc-pw-checklist__ok' : undefined}>
                  {checks.upper ? '✓' : '○'} Uppercase letter
                </li>
                <li className={checks.num ? 'hc-pw-checklist__ok' : undefined}>
                  {checks.num ? '✓' : '○'} Number
                </li>
                <li className={checks.sym ? 'hc-pw-checklist__ok' : undefined}>
                  {checks.sym ? '✓' : '○'} Symbol
                </li>
              </ul>
            </div>
          )}
        </div>

        <div className="hc-auth__field">
          <label htmlFor="signup-confirm" className="hc-auth__label">
            Confirm password
          </label>
          <input
            id="signup-confirm"
            type="password"
            autoComplete="new-password"
            className="hc-auth__input"
            placeholder="Re-enter your password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
          {confirm.length > 0 && password !== confirm && (
            <div className="hc-caps-warn" style={{ color: '#B45D5D' }}>
              Passwords do not match.
            </div>
          )}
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
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <div className="hc-auth__assist">
        <div>
          Already have an account?{' '}
          <button
            type="button"
            className="hc-auth__link"
            onClick={() => onNavigate('/sign-in')}
          >
            Sign in
          </button>
        </div>
      </div>
    </AuthLayout>
  );
};
