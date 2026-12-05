import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Clock3, Loader2, Mic, MicOff, ShieldCheck, SkipForward, Sparkles, Users, Video, VideoOff, X } from 'lucide-react';
import { Navigate, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { getSocket, socketEmit, socketOff, socketOn } from '../utils/socket';
import { setPendingCallStream } from '../utils/callMedia';
import { useAuthStore } from '../store/useAuthStore';

const Discovery = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { setNavigationHidden } = useOutletContext();
  const [mode, setMode] = useState('idle');
  const [queueSize, setQueueSize] = useState(0);
  const [matchedUser, setMatchedUser] = useState(null);
  const [matchedImageFailed, setMatchedImageFailed] = useState(false);
  const [proposalId, setProposalId] = useState(null);
  const [proposalExpiresAt, setProposalExpiresAt] = useState(null);
  const [proposalSeconds, setProposalSeconds] = useState(0);
  const [proposalAccepted, setProposalAccepted] = useState(false);
  const [queueNotice, setQueueNotice] = useState('');
  const [error, setError] = useState('');
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const previewRef = useRef(null);
  const proposalPreviewRef = useRef(null);
  const streamRef = useRef(null);
  const modeRef = useRef(mode);
  const keepStreamRef = useRef(false);
  const navigateTimerRef = useRef(null);
  const autoStartHandledRef = useRef(false);

  const releaseMedia = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (previewRef.current) previewRef.current.srcObject = null;
    if (proposalPreviewRef.current) proposalPreviewRef.current.srcObject = null;
    setPendingCallStream(null);
  }, []);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    setNavigationHidden(mode !== 'idle');
  }, [mode, setNavigationHidden]);

  useEffect(() => {
    if (previewRef.current) previewRef.current.srcObject = streamRef.current;
    if (proposalPreviewRef.current) proposalPreviewRef.current.srcObject = streamRef.current;
  }, [mode]);

  useEffect(() => {
    if (mode !== 'proposal' || !proposalExpiresAt) return undefined;

    const updateCountdown = () => {
      setProposalSeconds(Math.max(0, Math.ceil((proposalExpiresAt - Date.now()) / 1000)));
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 100);
    return () => clearInterval(interval);
  }, [mode, proposalExpiresAt]);

  useEffect(() => {
    const handleMatchProposal = ({ proposalId: id, expiresAt, matchedUser: peer } = {}) => {
      if (!id || !peer) {
        socketEmit('matching:leave');
        releaseMedia();
        setError('The match proposal was incomplete. Please try again.');
        setMode('idle');
        return;
      }

      setQueueNotice('');
      setProposalId(id);
      setProposalExpiresAt(Number.isFinite(expiresAt) ? expiresAt : Date.now() + 6000);
      setProposalAccepted(false);
      setMatchedUser(peer);
      setMatchedImageFailed(false);
      setMode('proposal');
    };

    const handleMatchConfirmed = ({ callId, initiatorId, matchedUser: peer } = {}) => {
      if (!callId || !peer) {
        if (callId) socketEmit('call:end', { callId });
        setError('The confirmed match was incomplete. Please try again.');
        setMode('idle');
        releaseMedia();
        return;
      }

      setProposalId(null);
      setProposalExpiresAt(null);
      setMatchedUser(peer);
      setMode('matched');
      keepStreamRef.current = true;
      setPendingCallStream(streamRef.current);
      navigateTimerRef.current = setTimeout(() => {
        navigate(`/call/${callId}`, {
          state: { initiatorId, matchedUser: peer }
        });
      }, 900);
    };

    const handleMatchSkipped = ({ reason, cooldownMinutes } = {}) => {
      setMode('queue');
      setProposalId(null);
      setProposalExpiresAt(null);
      setProposalAccepted(false);
      setMatchedUser(null);
      setQueueNotice(
        `${reason === 'you-skipped'
          ? 'You skipped that person.'
          : reason === 'partner-left'
            ? 'They left.'
            : 'They skipped.'} Finding someone else. You can meet again after ${cooldownMinutes || 3} minutes.`
      );
    };

    const handleQueueUpdate = ({ queueSize: count } = {}) => {
      setQueueSize(Number.isFinite(count) ? count : 0);
    };

    const handleMatchTimeout = () => {
      releaseMedia();
      setError('No one is available right now. Try again in a moment.');
      setMode('idle');
      setQueueNotice('');
    };

    const handleMatchingError = ({ error: message, code } = {}) => {
      releaseMedia();
      setError(message || 'Could not start matching. Please try again.');
      setMode('idle');
      setProposalId(null);
      setProposalExpiresAt(null);
      if (code === 'PROFILE_PHOTO_REQUIRED') {
        navigate('/profile', { replace: true, state: { requireProfilePhoto: true } });
      }
    };

    socketOn('matching:proposal', handleMatchProposal);
    socketOn('matching:confirmed', handleMatchConfirmed);
    socketOn('matching:skipped', handleMatchSkipped);
    socketOn('matching:queue-update', handleQueueUpdate);
    socketOn('matching:timeout', handleMatchTimeout);
    socketOn('matching:error', handleMatchingError);

    return () => {
      socketOff('matching:proposal', handleMatchProposal);
      socketOff('matching:confirmed', handleMatchConfirmed);
      socketOff('matching:skipped', handleMatchSkipped);
      socketOff('matching:queue-update', handleQueueUpdate);
      socketOff('matching:timeout', handleMatchTimeout);
      socketOff('matching:error', handleMatchingError);
      if (navigateTimerRef.current) clearTimeout(navigateTimerRef.current);
      if (modeRef.current === 'queue' || modeRef.current === 'proposal') {
        socketEmit('matching:leave');
      }
      if (!keepStreamRef.current) releaseMedia();
    };
  }, [navigate, releaseMedia]);

  const startMatching = useCallback(async () => {
    if (mode !== 'idle') return;
    if (!user?.profile_image_url) {
      navigate('/profile', {
        replace: true,
        state: { requireProfilePhoto: true }
      });
      return;
    }

    setError('');
    setQueueNotice('');
    setMode('starting');
    keepStreamRef.current = false;

    try {
      const socket = getSocket();
      if (!socket.connected) throw new Error('Reconnecting to the chat server. Please try again.');

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera and microphone access requires a supported browser and a secure connection.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });

      streamRef.current = stream;
      if (previewRef.current) previewRef.current.srcObject = stream;
      if (proposalPreviewRef.current) proposalPreviewRef.current.srcObject = stream;
      setMode('queue');
      socket.emit('matching:enter', {});
    } catch (mediaError) {
      releaseMedia();
      setMode('idle');
      setError(
        mediaError.name === 'NotAllowedError' || mediaError.name === 'PermissionDeniedError'
          ? 'Camera and microphone permission is needed to start a video chat.'
          : mediaError.message || 'Could not access your camera or microphone.'
      );
    }
  }, [mode, navigate, releaseMedia, user?.profile_image_url]);

  useEffect(() => {
    if (!user?.profile_image_url || location.state?.autoStartSearch !== true || autoStartHandledRef.current) return;
    autoStartHandledRef.current = true;
    navigate('/discover', { replace: true, state: null });
    startMatching();
  }, [location.state, navigate, startMatching, user?.profile_image_url]);

  const cancelMatching = () => {
    if (navigateTimerRef.current) clearTimeout(navigateTimerRef.current);
    socketEmit('matching:leave');
    keepStreamRef.current = false;
    releaseMedia();
    setMode('idle');
    setMatchedUser(null);
    setProposalId(null);
    setProposalExpiresAt(null);
    setProposalAccepted(false);
    setQueueNotice('');
    setError('');
  };

  const respondToProposal = (decision) => {
    if (!proposalId || mode !== 'proposal') return;
    if (decision === 'match') setProposalAccepted(true);
    socketEmit('matching:respond', { proposalId, decision });
  };

  const toggleTrack = (kind) => {
    const tracks = kind === 'audio'
      ? streamRef.current?.getAudioTracks()
      : streamRef.current?.getVideoTracks();
    if (!tracks?.length) return;

    tracks.forEach((track) => {
      track.enabled = !track.enabled;
    });

    if (kind === 'audio') setIsMuted((muted) => !muted);
    else setIsVideoOff((disabled) => !disabled);
  };

  if (!user?.profile_image_url) {
    return <Navigate to="/profile" replace state={{ requireProfilePhoto: true }} />;
  }

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-gray-400">
              <Sparkles className="h-4 w-4" />
              Find a new perspective
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">A conversation starts here.</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-gray-400">
              Preview first. Meet when you’re ready. Leave whenever you like.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.04] px-4 py-2 text-xs text-gray-300 backdrop-blur-xl">
            <span className="status-online h-2 w-2" />
            {mode === 'proposal'
              ? `Decision in ${proposalSeconds}s`
              : mode === 'queue'
                ? 'Finding a partner'
                : mode === 'matched'
                  ? 'Connecting'
                  : 'You’re in control'}
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)]">
          <section className="relative min-h-[360px] overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#181a1d] shadow-2xl shadow-black/25 sm:min-h-[520px]">
            {mode === 'proposal' ? (
              <>
                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-white/10 via-dark-card to-dark-bg">
                  <span className="flex h-40 w-40 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-7xl font-semibold text-white shadow-2xl backdrop-blur-xl">
                    {matchedUser?.username?.[0]?.toUpperCase() || '?'}
                  </span>
                </div>
                {matchedUser?.profile_image_url && !matchedImageFailed && (
                  <img
                    src={matchedUser.profile_image_url}
                    alt=""
                    onError={() => setMatchedImageFailed(true)}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/20" />
                <div className="absolute left-4 top-4 rounded-full border border-white/10 bg-black/45 px-4 py-2 text-xs text-white backdrop-blur-xl">
                  Match decision · {proposalSeconds}s
                </div>
                <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/65 to-transparent px-4 pb-4 pt-24 sm:px-7 sm:pb-7">
                  <div className="mb-4 text-white">
                    <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-white/65">Potential match</p>
                    <h2 className="mt-1 truncate text-2xl font-semibold sm:text-3xl">
                      {matchedUser?.username || 'Someone new'}
                    </h2>
                  </div>
                  <div className="flex w-full max-w-[480px] gap-3">
                    <button
                      type="button"
                      onClick={() => respondToProposal('match')}
                      disabled={proposalAccepted || proposalSeconds === 0}
                      aria-label={proposalAccepted ? 'Match selected' : `Match with ${matchedUser?.username || 'this person'}`}
                      className="btn btn-success min-h-12 flex-1 border-white/20 px-3 shadow-xl shadow-black/25"
                    >
                      <Check className="h-5 w-5" />
                      {proposalAccepted ? 'Match selected' : 'Match'}
                    </button>
                    <button
                      type="button"
                      onClick={() => respondToProposal('skip')}
                      disabled={proposalSeconds === 0}
                      aria-label={`Skip ${matchedUser?.username || 'this person'}`}
                      className="btn btn-secondary min-h-12 flex-1 border-white/20 bg-black/45 px-3 text-white shadow-xl shadow-black/25 hover:bg-black/65"
                    >
                      <SkipForward className="h-5 w-5" />
                      Skip
                    </button>
                  </div>
                  {proposalAccepted && (
                    <p role="status" className="mt-3 text-xs text-white/75">
                      Waiting for their choice. You can still skip before the timer ends.
                    </p>
                  )}
                </div>
                <div className="absolute right-4 top-4 z-30 h-28 w-40 overflow-hidden rounded-2xl border border-white/30 bg-dark-bg shadow-2xl sm:h-40 sm:w-56">
                  <video
                    ref={proposalPreviewRef}
                    autoPlay
                    playsInline
                    muted
                    className={`h-full w-full object-cover mirror ${isVideoOff ? 'invisible' : ''}`}
                  />
                  {isVideoOff && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-dark-card text-gray-300">
                      <VideoOff className="mb-2 h-7 w-7" />
                      <span className="text-xs">Camera off</span>
                    </div>
                  )}
                  {!isVideoOff && (
                    <span className="absolute bottom-2 left-2 rounded-full border border-white/10 bg-black/55 px-2.5 py-1 text-[11px] text-white backdrop-blur">
                      You
                    </span>
                  )}
                </div>
              </>
            ) : mode === 'queue' ? (
              <>
                <div className="absolute inset-0 flex flex-col items-center justify-center px-6 pb-32 text-center">
                  <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full border border-primary/25 bg-primary/10 text-primary-light shadow-lg shadow-primary/10">
                    <Loader2 className="h-9 w-9 animate-spin" />
                  </div>
                  <h2 className="text-xl font-semibold text-white">Looking for your next conversation</h2>
                  <p className="mt-2 max-w-md text-sm leading-6 text-gray-400">
                    You’ll connect when another person is ready too. You can leave the search at any time.
                  </p>
                  <div className="mt-5 flex items-center gap-2 text-sm text-primary-light">
                    <Users className="h-4 w-4" />
                    {queueSize > 1 ? `${queueSize} people ready to connect` : 'Waiting for another person'}
                  </div>
                </div>
                <div className="absolute right-3 top-3 z-20 h-24 w-36 overflow-hidden rounded-2xl border border-white/25 bg-dark-bg shadow-2xl sm:right-5 sm:top-5 sm:h-40 sm:w-56">
                  <video
                    ref={previewRef}
                    autoPlay
                    playsInline
                    muted
                    className={`h-full w-full object-cover ${isVideoOff ? 'invisible' : 'mirror'}`}
                  />
                  {isVideoOff && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-dark-card text-gray-300">
                      <VideoOff className="mb-2 h-7 w-7" />
                      <span className="text-xs">Camera off</span>
                    </div>
                  )}
                  {!isVideoOff && (
                    <span className="absolute bottom-2 left-2 rounded-full border border-white/10 bg-black/55 px-2.5 py-1 text-[11px] text-white backdrop-blur">
                      You
                    </span>
                  )}
                </div>
                <div className="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/70 to-transparent p-3 pt-14 sm:p-5 sm:pt-16">
                  <button
                    type="button"
                    onClick={cancelMatching}
                    className="btn btn-secondary flex w-full items-center justify-center gap-2 py-3"
                  >
                    <X className="h-5 w-5" />
                    Cancel search
                  </button>
                  <div className="mt-3 flex gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTrack('audio')}
                      aria-label={isMuted ? 'Turn microphone on' : 'Mute microphone'}
                      title={isMuted ? 'Turn microphone on' : 'Mute microphone'}
                      className="btn btn-secondary flex flex-1 items-center justify-center gap-2 !px-3"
                    >
                      {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      {isMuted ? 'Unmute' : 'Mute'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleTrack('video')}
                      aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
                      title={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
                      className="btn btn-secondary flex flex-1 items-center justify-center gap-2 !px-3"
                    >
                      {isVideoOff ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                      {isVideoOff ? 'Turn camera on' : 'Turn camera off'}
                    </button>
                  </div>
                </div>
              </>
            ) : streamRef.current && mode !== 'matched' ? (
              <>
                <video
                  ref={previewRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full min-h-[360px] w-full object-cover sm:min-h-[520px] ${isVideoOff ? 'invisible' : 'mirror'}`}
                />
                {isVideoOff && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-dark-card text-gray-300">
                    <VideoOff className="mb-3 h-12 w-12" />
                    Camera is off
                  </div>
                )}
                <div className="absolute bottom-4 left-4 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-xs text-white backdrop-blur-xl">
                  Your preview
                </div>
              </>
            ) : (
              <div className="flex min-h-[360px] h-full flex-col items-center justify-center px-6 text-center sm:min-h-[520px]">
                <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/15 text-primary-light">
                  {mode === 'queue' || mode === 'starting' || mode === 'matched'
                    ? <Loader2 className="h-9 w-9 animate-spin" />
                    : <Video className="h-9 w-9" />}
                </div>
                <h2 className="text-xl font-semibold text-white">
                  {mode === 'matched'
                    ? `Matched with ${matchedUser?.username || 'someone'}`
                    : mode === 'queue'
                      ? 'Looking for your next conversation'
                      : mode === 'starting'
                        ? 'Preparing your camera'
                        : 'Your next conversation starts here'}
                </h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-gray-400">
                  {mode === 'queue'
                    ? 'You’ll connect when another person is ready too. You can leave the queue at any time.'
                    : mode === 'matched'
                      ? `Opening your video chat with ${matchedUser?.username || 'your match'}.`
                      : 'Your video preview will appear here after you allow camera and microphone access.'}
                </p>
                {mode === 'queue' && (
                  <div className="mt-5 flex items-center gap-2 text-sm text-primary-light">
                    <Users className="h-4 w-4" />
                    {queueSize > 1 ? `${queueSize} people ready to connect` : 'Waiting for another person'}
                  </div>
                )}
              </div>
            )}
          </section>

          <aside className="flex flex-col gap-4">
            <div className="card !rounded-[1.75rem] !p-5 sm:!p-6">
              <div className="mb-4 flex items-center gap-3">
                {mode === 'proposal'
                  ? <Clock3 className="h-6 w-6 text-primary-light" />
                  : <ShieldCheck className="h-6 w-6 text-accent-green" />}
                <h2 className="text-lg font-semibold text-white">
                  {mode === 'proposal' ? 'Your next connection' : 'Before you connect'}
                </h2>
              </div>
              {mode === 'proposal' ? (
                <>
                  <p className="text-xl font-semibold text-white">Your decision</p>
                  <p className="mt-2 text-sm leading-6 text-gray-400">
                    Choose Match or Skip directly on the video. If you both choose Match, you’ll connect now; otherwise the call starts when the timer ends unless either of you skips.
                  </p>
                  <div className="mt-4 flex items-center gap-2 text-sm text-primary-light">
                    <Clock3 className="h-4 w-4" />
                    {proposalSeconds > 0 ? `${proposalSeconds} seconds remaining` : 'Connecting…'}
                  </div>
                </>
              ) : (
                <ul className="space-y-3 text-sm leading-6 text-gray-400">
                  <li>Camera and microphone are requested only after you press start.</li>
                  <li>Skip any potential match or leave the search whenever you want.</li>
                  <li>Never share passwords, financial details, or your home address.</li>
                </ul>
              )}
            </div>

            {mode === 'proposal' ? (
              <button onClick={cancelMatching} className="btn btn-secondary flex w-full items-center justify-center gap-2 py-4">
                <X className="h-5 w-5" />
                Cancel search
              </button>
            ) : mode === 'idle' || mode === 'starting' ? (
              <button
                onClick={startMatching}
                disabled={mode === 'starting'}
                className="btn btn-primary flex w-full items-center justify-center gap-2 py-4 text-base disabled:cursor-not-allowed disabled:opacity-60"
              >
                {mode === 'starting'
                  ? <Loader2 className="h-5 w-5 animate-spin" />
                  : <Video className="h-5 w-5" />}
                {mode === 'starting' ? 'Starting…' : 'Start video chat'}
              </button>
            ) : null}

            {mode === 'proposal' && (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => toggleTrack('audio')}
                  aria-label={isMuted ? 'Turn microphone on' : 'Mute microphone'}
                  title={isMuted ? 'Turn microphone on' : 'Mute microphone'}
                  className="btn btn-secondary flex flex-1 items-center justify-center gap-2 !px-3"
                >
                  {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  {isMuted ? 'Unmute' : 'Mute'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleTrack('video')}
                  aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
                  title={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
                  className="btn btn-secondary flex flex-1 items-center justify-center gap-2 !px-3"
                >
                  {isVideoOff ? 'Turn camera on' : 'Turn camera off'}
                </button>
              </div>
            )}

            {queueNotice && (
              <div role="status" className="rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm text-primary-light">
                {queueNotice}
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-2xl border border-accent-red/30 bg-accent-red/10 p-4 text-sm text-red-200">
                {error}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};

export default Discovery;
