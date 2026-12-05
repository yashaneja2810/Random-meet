import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Aperture, ArrowRight, Loader2, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

const Register = () => {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    confirmPassword: '',
    email: '',
  });
  const [error, setError] = useState('');
  const { register, isLoading } = useAuthStore();
  const navigate = useNavigate();

  const handleChange = (event) => {
    setFormData({ ...formData, [event.target.name]: event.target.value });
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!formData.username || !formData.password) {
      setError('Username and password are required');
      return;
    }
    if (formData.username.length < 3) {
      setError('Username must be at least 3 characters');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(formData.username)) {
      setError('Username can only contain letters, numbers, and underscores');
      return;
    }

    const result = await register({
      username: formData.username,
      password: formData.password,
      email: formData.email || undefined,
    });

    if (result.success) navigate('/dashboard');
    else setError(result.error);
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-8 sm:px-8">
      <div className="pointer-events-none absolute -left-40 top-1/4 h-96 w-96 rounded-full bg-white/[0.045] blur-[100px]" />
      <div className="pointer-events-none absolute -right-36 bottom-0 h-96 w-96 rounded-full bg-gray-400/[0.04] blur-[110px]" />
      <div className="relative grid w-full max-w-6xl overflow-hidden rounded-[2rem] border border-white/[0.09] bg-[#17191c]/65 shadow-2xl shadow-black/30 backdrop-blur-2xl lg:min-h-[720px] lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.07] p-10 lg:flex xl:p-14">
          <div className="pointer-events-none absolute -right-24 top-20 h-80 w-80 rounded-full border border-white/[0.08] bg-white/[0.025]" />
          <div className="pointer-events-none absolute right-4 top-48 h-56 w-56 rounded-full border border-white/[0.07]" />
          <Link to="/register" className="relative flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-dark-bg">
              <Aperture className="h-5 w-5" />
            </span>
            <span className="text-base font-semibold tracking-tight text-white">Random Meet</span>
          </Link>

          <div className="relative max-w-lg">
            <p className="mb-5 text-xs font-medium uppercase tracking-[0.2em] text-gray-500">A fresh perspective awaits</p>
            <h1 className="text-5xl font-semibold leading-[1.08] tracking-[-0.045em] text-white xl:text-6xl">
              More than a face on a screen.
            </h1>
            <p className="mt-6 max-w-md text-base leading-7 text-gray-400">
              Create a space for genuine moments. Meet new people, share a little time, and see where a conversation goes.
            </p>
            <div className="mt-10 flex gap-3">
              <span className="h-1 w-12 rounded-full bg-white/80" />
              <span className="h-1 w-6 rounded-full bg-white/20" />
              <span className="h-1 w-6 rounded-full bg-white/20" />
            </div>
          </div>
          <p className="relative text-xs text-gray-600">Good conversations begin with being yourself.</p>
        </section>

        <section className="flex items-center justify-center p-6 sm:p-10 lg:p-12">
          <div className="w-full max-w-md">
            <Link to="/register" className="mb-8 flex items-center gap-2.5 lg:hidden">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-dark-bg">
                <Aperture className="h-5 w-5" />
              </span>
              <span className="font-semibold text-white">Random Meet</span>
            </Link>

            <p className="mb-3 text-xs font-medium uppercase tracking-[0.2em] text-gray-500">Join the conversation</p>
            <h2 className="text-3xl font-semibold tracking-tight text-white">Create your account</h2>
            <p className="mt-2 text-sm leading-6 text-gray-400">A few details, then you’re ready to meet.</p>

            {error && (
              <div role="alert" className="mt-5 rounded-xl border border-accent-red/25 bg-accent-red/10 p-3.5 text-sm text-red-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-gray-300">Username</label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                  <input
                    id="username"
                    type="text"
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    className="input pl-11"
                    placeholder="Choose a username"
                    autoComplete="username"
                    minLength={3}
                    maxLength={50}
                    required
                    disabled={isLoading}
                  />
                </div>
                <p className="mt-1.5 text-xs text-gray-600">3+ characters, letters, numbers, and underscores</p>
              </div>
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-gray-300">
                  Email <span className="font-normal text-gray-600">Optional</span>
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                  <input
                    id="email"
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className="input pl-11"
                    placeholder="you@example.com"
                    autoComplete="email"
                    disabled={isLoading}
                  />
                </div>
                <p className="mt-1.5 text-xs text-gray-600">Email-based recovery is not configured yet.</p>
              </div>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-gray-300">Password</label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                  <input
                    id="password"
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    className="input pl-11"
                    placeholder="At least 6 characters"
                    autoComplete="new-password"
                    minLength={6}
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="confirmPassword" className="mb-1.5 block text-sm font-medium text-gray-300">Confirm password</label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                  <input
                    id="confirmPassword"
                    type="password"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    className="input pl-11"
                    placeholder="Enter your password again"
                    autoComplete="new-password"
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>
              <button type="submit" disabled={isLoading} className="btn btn-primary mt-2 w-full !py-3.5">
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {isLoading ? 'Creating your account…' : 'Create account'}
                {!isLoading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-gray-500">
              Already have an account?{' '}
              <Link to="/login" className="font-medium text-white underline decoration-white/25 underline-offset-4 transition hover:decoration-white">
                Sign in
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
};

export default Register;
