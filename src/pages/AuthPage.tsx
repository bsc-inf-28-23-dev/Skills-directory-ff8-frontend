
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import api from '../services/api';

type UserRole = 'resident' | 'service_provider';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthResponse {
  message: string;
  accessToken: string;
  user: User;
}

interface LoginResponse {
  accessToken: string;
}

export default function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const isRegister = location.pathname === '/register';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole | ''>('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isRegister && !role) {
      setError('Please select an account type before continuing.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (isRegister) {
        const response = await api.post<AuthResponse>(
          '/auth/register',
          {
            name,
            email,
            password,
            role,
          },
        );

        sessionStorage.setItem(
          'accessToken',
          response.data.accessToken,
        );

        sessionStorage.setItem(
          'user',
          JSON.stringify(response.data.user),
        );

        setSuccess(response.data.message);
      } else {
        const response = await api.post<LoginResponse>(
          '/auth/login',
          {
            email,
            password,
          },
        );

        sessionStorage.setItem(
          'accessToken',
          response.data.accessToken,
        );

        const userResponse = await api.get<User>('/users/me');

        sessionStorage.setItem(
          'user',
          JSON.stringify(userResponse.data),
        );

        setSuccess('Login successful.');
      }

      navigate('/dashboard');
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const message = err.response?.data?.message;

        setError(
          Array.isArray(message)
            ? message.join(', ')
            : message || 'Something went wrong. Please try again.',
        );
      } else {
        setError('An unexpected error occurred.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-brand">
        <div className="brand-content">
          <span className="brand-logo">SD</span>

          <h1>Skillz Directory</h1>

          <p>
            Discover skilled professionals. Connect with the right
            people. Get things done.
          </p>
        </div>
      </section>

      <section className="auth-form-section">
        <div className="auth-form-container">

          <Link
            to="/"
            className="auth-back-home"
            aria-label="Back to home page"
            title="Back to home page"
          >
            <span aria-hidden="true">←</span>
            <span>Back to Home</span>
          </Link>

          <div className="auth-heading">
            <span className="eyebrow">SKILLZ DIRECTORY</span>

            <h2>
              {isRegister ? 'Create your account' : 'Welcome back'}
            </h2>

            <p>
              {isRegister
                ? 'Join our community and discover opportunities.'
                : 'Sign in to continue to your account.'}
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            {isRegister && (
              <>
                <div className="account-type-section">
                  <h3>How would you like to use Skillz Directory?</h3>

                  <p>
                    Choose your account type to get started.
                  </p>

                  <div className="account-type-options">
                    <button
                      type="button"
                      className={`account-type-card ${
                        role === 'resident' ? 'selected' : ''
                      }`}
                      onClick={() => setRole('resident')}
                      aria-pressed={role === 'resident'}
                    >
                      <span className="account-type-icon">🏠</span>

                      <span className="account-type-title">
                        I'm a Resident
                      </span>

                      <span className="account-type-description">
                        I want to find and hire skilled professionals.
                      </span>

                      <span className="account-type-check">
                        {role === 'resident'
                          ? '✓ Selected'
                          : 'Select account'}
                      </span>
                    </button>

                    <button
                      type="button"
                      className={`account-type-card ${
                        role === 'service_provider' ? 'selected' : ''
                      }`}
                      onClick={() => setRole('service_provider')}
                      aria-pressed={role === 'service_provider'}
                    >
                      <span className="account-type-icon">🛠️</span>

                      <span className="account-type-title">
                        I'm a Service Provider
                      </span>

                      <span className="account-type-description">
                        I want to showcase my skills and offer services.
                      </span>

                      <span className="account-type-check">
                        {role === 'service_provider'
                          ? '✓ Selected'
                          : 'Select account'}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="name">Full name</label>

                  <input
                    id="name"
                    type="text"
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={100}
                    required
                  />
                </div>
              </>
            )}

            <div className="form-group">
              <label htmlFor="email">Email address</label>

              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={150}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>

              <input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                maxLength={72}
                required
              />
            </div>

            {error && (
              <div className="form-message error" role="alert">
                {error}
              </div>
            )}

            {success && (
              <div className="form-message success" role="status">
                {success}
              </div>
            )}

            <button
              className="auth-submit"
              type="submit"
              disabled={loading}
            >
              {loading
                ? 'Please wait...'
                : isRegister
                  ? 'Create account'
                  : 'Sign in'}
            </button>
          </form>

          <p className="auth-switch">
            {isRegister
              ? 'Already have an account? '
              : "Don't have an account? "}

            <Link to={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Sign in' : 'Create account'}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
