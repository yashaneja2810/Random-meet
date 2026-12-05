import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Aperture, ArrowRight, Loader2, LockKeyhole, Sparkles, UserRound } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

const Login = () => {
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const { login, isLoading } = useAuthStore();
  const navigate = useNavigate();

  const handleChange = (event) => {
    setFormData({ ...formData, [event.target.name]: event.target.value });
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!formData.username || !formData.password) {
      setError('Please fill in all fields');
      return;
    }

    const result = await login(formData);
    if (result.success) navigate('/dashboard');
    else setError(result.error);
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-8 sm:px-8">
      <div className="pointer-events-none absolute -left-40 top-1/4 h-96 w-96 rounded-full bg-white/[0.045] blur-[100px]" />
      <div className="pointer-events-none absolute -right-36 bottom-0 h-96 w-96 rounded-full bg-gray-400/[0.04] blur-[110px]" />
      <div className="relative grid w-full max-w-6xl overflow-hidden rounded-[2rem] border border-white/[0.09] bg-[#17191c]/65 shadow-2xl shadow-black/30 backdrop-blur-2xl lg:min-h-[680px] lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.07] p-10 lg:flex xl:p-14">
          <div className="pointer-events-none absolute -right-24 top-20 h-80 w-80 rounded-full border border-white/[0.08] bg-white/[0.025]" />
          <div className="pointer-events-none absolute right-4 top-48 h-56 w-56 rounded-full border border-white/[0.07]" />
          <Link to="/login" className="relative flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-dark-bg">
              <Aperture className="h-5 w-5" />
            </span>
            <span className="text-base font-semibold tracking-tight text-white">Random Meet</span>
          </Link>

          <div className="relative max-w-lg">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.045] px-3 py-1.5 text-xs text-gray-300">
              <Sparkles className="h-3.5 w-3.5" />
              A space for real conversation
            </div>
            <h1 className="text-5xl font-semibold leading-[1.08] tracking-[-0.045em] text-white xl:text-6xl">
              Meet beyond your everyday.
            </h1>
            <p className="mt-6 max-w-md text-base leading-7 text-gray-400">
              Thoughtful connections start with a simple hello. Find someone new, face-to-face, when you feel ready.
            </p>
            <div className="mt-10 flex items-center gap-3 border-t border-white/[0.08] pt-5">
              <span className="flex -space-x-2">
                {['R', 'M', 'J'].map((initial, index) => (
                  <span key={initial} className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#191c20] text-xs font-medium text-white ${index === 0 ? 'bg-[#596068]' : index === 1 ? 'bg-[#737a81]' : 'bg-[#90969c]'}`}>
                    {initial}
                  </span>
                ))}
              </span>
              <p className="text-xs leading-5 text-gray-500">A new point of view<br /><span className="text-gray-300">is one conversation away.</span></p>
            </div>
          </div>

          <p className="relative text-xs text-gray-600">Be curious. Be kind. Keep it human.</p>
        </section>

        <section className="flex items-center justify-center p-6 sm:p-10 lg:p-12">
          <div className="w-full max-w-md">
            <Link to="/login" className="mb-10 flex items-center gap-2.5 lg:hidden">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-dark-bg">
                <Aperture className="h-5 w-5" />
              </span>
              <span className="font-semibold text-white">Random Meet</span>
            </Link>

            <p className="mb-3 text-xs font-medium uppercase tracking-[0.2em] text-gray-500">Welcome back</p>
            <h2 className="text-3xl font-semibold tracking-tight text-white">Sign in to your space</h2>
            <p className="mt-2 text-sm leading-6 text-gray-400">Pick up where your next conversation begins.</p>

            {error && (
              <div role="alert" className="mt-6 rounded-xl border border-accent-red/25 bg-accent-red/10 p-3.5 text-sm text-red-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div>
                <label htmlFor="username" className="mb-2 block text-sm font-medium text-gray-300">Username</label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                  <input
                    id="username"
                    type="text"
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    className="input pl-11"
                    placeholder="Your username"
                    autoComplete="username"
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-medium text-gray-300">Password</label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                  <input
                    id="password"
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    className="input pl-11"
                    placeholder="Your password"
                    autoComplete="current-password"
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>
              <button type="submit" disabled={isLoading} className="btn btn-primary mt-2 w-full !py-3.5">
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {isLoading ? 'Signing in…' : 'Sign in'}
                {!isLoading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <p className="mt-7 text-center text-sm text-gray-500">
              New to Random Meet?{' '}
              <Link to="/register" className="font-medium text-white underline decoration-white/25 underline-offset-4 transition hover:decoration-white">
                Create an account
              </Link>
            </p>
            <div className="mt-10 flex items-center justify-center gap-2 border-t border-white/[0.07] pt-5 text-xs text-gray-600">
              <LockKeyhole className="h-3.5 w-3.5" />
              Your conversations are yours. Stay in control.
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};

export default Login;
