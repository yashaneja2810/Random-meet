import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Compass,
  MessageCircle,
  Radio,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { userAPI, discoveryAPI } from '../utils/api';

const Dashboard = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    friendsCount: 0,
    callsCount: 0,
    pendingRequests: 0,
  });
  const [discoveryStats, setDiscoveryStats] = useState({
    onlineUsers: 0,
    queueSize: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    setStatsError('');
    setLoading(true);
    try {
      const [userStatsRes, discoveryStatsRes] = await Promise.all([
        userAPI.getStats(),
        discoveryAPI.getStats(),
      ]);
      setStats(userStatsRes.data.stats);
      setDiscoveryStats(discoveryStatsRes.data.stats);
    } catch (error) {
      console.error('Failed to load stats:', error);
      setStatsError('Some dashboard information could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    { icon: Users, label: 'Connections', value: stats.friendsCount, note: 'People in your circle' },
    { icon: Video, label: 'Conversations', value: stats.callsCount, note: 'Calls you have shared' },
    { icon: Radio, label: 'People online', value: discoveryStats.onlineUsers, note: 'Ready to meet right now' },
  ];

  return (
    <div className="page-shell">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-gray-500">Your space</p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Good to see you, {user?.username || 'there'}.
          </h1>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.035] px-3.5 py-2 text-xs text-gray-400">
          <span className="status-online h-2 w-2" />
          Your account is active
        </div>
      </header>

      {statsError && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent-red/30 bg-accent-red/10 p-4 text-sm text-red-200">
          <span>{statsError}</span>
          <button type="button" onClick={loadStats} className="font-semibold text-white underline underline-offset-4">
            Try again
          </button>
        </div>
      )}

      <section className="relative isolate mb-6 overflow-hidden rounded-[2rem] border border-white/[0.1] bg-gradient-to-br from-[#292d31] via-[#1b1e22] to-[#17191c] p-6 shadow-2xl shadow-black/20 sm:p-9 lg:p-11">
        <div className="pointer-events-none absolute -right-20 -top-32 -z-10 h-96 w-96 rounded-full border border-white/[0.06] bg-white/[0.025] blur-[1px]" />
        <div className="pointer-events-none absolute right-8 top-10 -z-10 h-56 w-56 rounded-full bg-white/[0.05] blur-3xl" />
        <div className="grid items-center gap-9 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="max-w-2xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs text-gray-300 backdrop-blur-xl">
              <Sparkles className="h-3.5 w-3.5 text-gray-200" />
              A little less scrolling. A little more connecting.
            </div>
            <h2 className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-white sm:text-5xl">
              Your next great conversation starts with <span className="text-gray-400">hello.</span>
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-gray-400 sm:text-base">
              Meet someone new face-to-face, at your pace. Preview your camera first and choose when you are ready.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={() => navigate('/discover')} className="btn btn-primary">
                <Compass className="h-4 w-4" />
                Meet someone
                <ArrowUpRight className="h-4 w-4" />
              </button>
              <button onClick={() => navigate('/profile')} className="btn btn-secondary">
                Set up your profile
              </button>
            </div>
          </div>

          <div className="relative mx-auto flex w-full max-w-sm items-center justify-center py-4 lg:min-h-[260px]">
            <div className="absolute h-56 w-56 rounded-full border border-white/[0.08] sm:h-64 sm:w-64" />
            <div className="absolute h-44 w-44 rounded-full border border-white/[0.09] sm:h-52 sm:w-52" />
            <div className="absolute h-32 w-32 rounded-full bg-white/[0.07] blur-2xl" />
            <div className="soft-float relative flex h-28 w-28 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] shadow-2xl shadow-black/20 backdrop-blur-xl sm:h-32 sm:w-32">
              <Users className="h-11 w-11 text-gray-100" strokeWidth={1.2} />
            </div>
            <div className="absolute left-[12%] top-[15%] flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-[#262a2e] text-gray-200 shadow-xl">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div className="absolute bottom-[13%] right-[12%] flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-[#262a2e] text-gray-200 shadow-xl">
              <Video className="h-5 w-5" />
            </div>
            <div className="absolute right-0 top-[22%] rounded-2xl border border-white/10 bg-[#1d2024]/85 px-3.5 py-2.5 shadow-xl backdrop-blur-xl">
              <p className="flex items-center gap-2 text-[11px] text-gray-400">
                <span className="status-online h-1.5 w-1.5" /> Live community
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                {loading ? '…' : statsError ? '—' : `${discoveryStats.onlineUsers} online now`}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        {statCards.map((stat) => (
          <article key={stat.label} className="card flex items-center gap-4 !rounded-2xl !p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.05] text-gray-200">
              <stat.icon className="h-5 w-5" strokeWidth={1.7} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-gray-500">{stat.label}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-white">
                {loading ? <span className="inline-block h-7 w-10 animate-pulse rounded bg-white/10" /> : statsError ? '—' : stat.value}
              </p>
              <p className="mt-0.5 truncate text-xs text-gray-500">{stat.note}</p>
            </div>
          </article>
        ))}
      </div>

      {stats.pendingRequests > 0 && (
        <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.045] p-5 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] text-white">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-medium text-white">
                {stats.pendingRequests} friend request{stats.pendingRequests === 1 ? '' : 's'}
              </h3>
              <p className="mt-1 text-sm text-gray-400">Someone would like to connect with you.</p>
            </div>
          </div>
          <button onClick={() => navigate('/friends?tab=requests')} className="btn btn-secondary !py-2.5">
            Review requests <ArrowUpRight className="h-4 w-4" />
          </button>
        </section>
      )}

      <section className="mb-8">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Your shortcuts</h2>
            <p className="mt-1 text-sm text-gray-500">Everything you need to stay connected.</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { icon: Users, title: 'Your connections', copy: `${stats.friendsCount} people in your circle`, action: () => navigate('/friends') },
            { icon: MessageCircle, title: 'Messages', copy: 'Pick up a conversation', action: () => navigate('/messages') },
          ].map((item) => (
            <button key={item.title} onClick={item.action} className="card-hover flex items-center gap-4 !rounded-2xl !p-5 text-left">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/[0.06] text-gray-200">
                <item.icon className="h-5 w-5" strokeWidth={1.7} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-white">{item.title}</span>
                <span className="mt-1 block truncate text-sm text-gray-500">{item.copy}</span>
              </span>
              <ArrowUpRight className="h-4 w-4 text-gray-500" />
            </button>
          ))}
        </div>
      </section>

      <section className="card !rounded-2xl !p-5 sm:!p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06] text-gray-200">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-semibold text-white">A better way to meet</h2>
            <p className="mt-1 text-sm text-gray-500">You are always in control of your camera and your conversation.</p>
          </div>
        </div>
        <div className="grid gap-4 text-sm sm:grid-cols-3">
          {[
            ['01', 'Preview first', 'Check your camera before joining the search.'],
            ['02', 'Choose together', 'Connect when you both want to meet.'],
            ['03', 'Leave any time', 'Skip or end a conversation whenever you like.'],
          ].map(([step, title, copy]) => (
            <div key={step} className="border-t border-white/[0.08] pt-4">
              <p className="text-xs font-medium tracking-[0.15em] text-gray-600">{step}</p>
              <p className="mt-2 font-medium text-gray-200">{title}</p>
              <p className="mt-1 leading-6 text-gray-500">{copy}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Dashboard;
