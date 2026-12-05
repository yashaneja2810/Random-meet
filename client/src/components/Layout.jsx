import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Aperture, Compass, Home, LogOut, MessageCircle, UserRound, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';

const Layout = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [navigationHidden, setNavigationHidden] = useState(false);

  useEffect(() => {
    if (pathname !== '/discover') setNavigationHidden(false);
  }, [pathname]);

  if (pathname.startsWith('/call/')) {
    return (
      <main className="min-h-screen bg-dark-bg">
        <Outlet />
      </main>
    );
  }

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { path: '/dashboard', icon: Home, label: 'Overview' },
    { path: '/discover', icon: Compass, label: 'Discover' },
    { path: '/friends', icon: Users, label: 'Connections' },
    { path: '/messages', icon: MessageCircle, label: 'Messages' },
    { path: '/profile', icon: UserRound, label: 'Your profile' },
  ];

  const userAvatar = user?.profile_image_url ? (
    <img src={user.profile_image_url} alt="" className="h-full w-full rounded-full object-cover" />
  ) : (
    <span className="text-sm font-semibold text-white">{user?.username?.[0]?.toUpperCase() || 'U'}</span>
  );
  const hideNavigation = pathname === '/discover' && navigationHidden;

  return (
    <div className="relative flex min-h-screen bg-dark-bg">
      {!hideNavigation && (
      <aside className="sticky top-0 hidden h-screen w-[272px] shrink-0 flex-col border-r border-white/[0.07] bg-[#17191c]/85 px-4 py-5 backdrop-blur-2xl md:flex">
        <NavLink to="/dashboard" className="mb-9 flex items-center gap-3 px-3 py-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-dark-bg shadow-lg shadow-white/10">
            <Aperture className="h-5 w-5" strokeWidth={2.2} />
          </span>
          <span>
            <span className="block text-[15px] font-semibold tracking-tight text-white">Random Meet</span>
            <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.2em] text-gray-500">A little more human</span>
          </span>
        </NavLink>

        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-gray-500">Your space</p>
        <nav aria-label="Main navigation" className="space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                  isActive
                    ? 'bg-white/[0.095] text-white shadow-inner shadow-white/[0.025]'
                    : 'text-gray-400 hover:bg-white/[0.045] hover:text-gray-100'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon className={`h-[18px] w-[18px] ${isActive ? 'text-white' : 'text-gray-500 group-hover:text-gray-300'}`} strokeWidth={1.8} />
                  <span className="flex-1">{item.label}</span>
                  {isActive && <span className="h-1.5 w-1.5 rounded-full bg-white/80" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto rounded-2xl border border-white/[0.07] bg-white/[0.035] p-4">
          <div className="mb-4 flex items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-white/10">
              {userAvatar}
              <span className="status-online absolute bottom-0 right-0 h-2.5 w-2.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{user?.username || 'Your account'}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
                <span className="h-1.5 w-1.5 rounded-full bg-accent-green" />
                Available to connect
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-medium text-gray-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>
      )}

      {!hideNavigation && (
      <header className="fixed inset-x-0 top-0 z-30 flex h-[68px] items-center justify-between border-b border-white/[0.07] bg-[#17191c]/90 px-4 backdrop-blur-2xl md:hidden">
        <NavLink to="/dashboard" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-dark-bg">
            <Aperture className="h-[18px] w-[18px]" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-white">Random Meet</span>
        </NavLink>
        <div className="flex items-center gap-2">
          <span className="max-w-28 truncate text-xs text-gray-400">{user?.username}</span>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-gray-300 transition hover:bg-white/10"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>
      )}

      <main className={`min-h-screen min-w-0 flex-1 overflow-y-auto ${hideNavigation ? 'pb-0 pt-0' : 'pb-24 pt-[68px] md:pb-0 md:pt-0'}`}>
        <Outlet context={{ setNavigationHidden }} />
      </main>

      {!hideNavigation && <nav
        aria-label="Main navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-white/[0.08] bg-[#17191c]/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-2xl md:hidden"
      >
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            aria-label={item.label}
            className={({ isActive }) =>
              `flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] transition ${
                isActive ? 'font-medium text-white' : 'text-gray-500 hover:text-gray-200'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`flex h-7 w-10 items-center justify-center rounded-xl transition ${isActive ? 'bg-white/[0.1]' : ''}`}>
                  <item.icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </span>
                <span className="truncate">{item.label === 'Your profile' ? 'Profile' : item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>}
    </div>
  );
};

export default Layout;
