import { useCallback, useEffect, useRef, useState } from 'react';
import Peer from 'simple-peer';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Check, ImagePlus, Loader2, MessageCircle, Mic, MicOff, PhoneOff, Send, SkipForward, SlidersHorizontal, UserPlus, Video, VideoOff, X } from 'lucide-react';
import { getSocket } from '../utils/socket';
import { useAuthStore } from '../store/useAuthStore';
import { friendsAPI } from '../utils/api';
import { takePendingCallStream, setPendingCallStream } from '../utils/callMedia';
import { createVideoEffects } from '../utils/videoEffects';

const VIDEO_FILTERS = [
  { id: 'original', label: 'Original', css: '' },
  { id: 'vivid', label: 'Vivid', css: 'saturate(1.45) contrast(1.12)' },
  { id: 'warm', label: 'Warm', css: 'sepia(0.14) saturate(1.15)' },
  { id: 'cool', label: 'Cool', css: 'hue-rotate(12deg) saturate(1.1)' },
  { id: 'noir', label: 'Noir', css: 'grayscale(1) contrast(1.2)' },
  { id: 'sepia', label: 'Sepia', css: 'sepia(0.8)' },
  { id: 'soft', label: 'Soft', css: 'brightness(1.08) contrast(0.9) saturate(0.9)' },
  { id: 'dream', label: 'Dream', css: 'brightness(1.08) saturate(1.25) contrast(0.94)' },
  { id: 'cinema', label: 'Cinema', css: 'contrast(1.18) saturate(1.1) brightness(0.94)' },
  { id: 'vintage', label: 'Vintage', css: 'sepia(0.25) contrast(0.92) saturate(0.85)' },
  { id: 'crisp', label: 'Crisp', css: 'contrast(1.25) saturate(1.1)' },
  { id: 'rose', label: 'Rose', css: 'hue-rotate(-12deg) saturate(1.2)' },
  { id: 'ocean', label: 'Ocean', css: 'hue-rotate(25deg) saturate(1.2)' },
  { id: 'fade', label: 'Fade', css: 'contrast(0.88) saturate(0.72) brightness(1.05)' },
  { id: 'dramatic', label: 'Dramatic', css: 'contrast(1.32) saturate(0.92)' }
];

const VIRTUAL_BACKGROUNDS = [
  { id: 'studio', label: 'Studio' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'soft', label: 'Soft light' }
];

const VideoCall = () => {
  const { callId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [status, setStatus] = useState('preparing');
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [peerMuted, setPeerMuted] = useState(false);
  const [peerVideoOff, setPeerVideoOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [peerProfile, setPeerProfile] = useState(location.state?.matchedUser || null);
  const [remoteVideoReady, setRemoteVideoReady] = useState(false);
  const [profileImageFailed, setProfileImageFailed] = useState(false);
  const [profileImageLoaded, setProfileImageLoaded] = useState(false);
  const [connectionRequested, setConnectionRequested] = useState(false);
  const [connectionRejected, setConnectionRejected] = useState(false);
  const [incomingConnectionRequest, setIncomingConnectionRequest] = useState(false);
  const [connectionResponsePending, setConnectionResponsePending] = useState(false);
  const [connectedAsFriends, setConnectedAsFriends] = useState(false);
  const [friendshipStatus, setFriendshipStatus] = useState('checking');
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const [skipConfirmation, setSkipConfirmation] = useState(false);
  const [effectsOpen, setEffectsOpen] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState('original');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [background, setBackground] = useState(null);
  const [effectsError, setEffectsError] = useState('');
  const [error, setError] = useState('');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const chatMessagesEndRef = useRef(null);
  const localStreamRef = useRef(null);
  const sourceStreamRef = useRef(null);
  const videoEffectsRef = useRef(null);
  const customBackgroundUrlRef = useRef(null);
  const backgroundInputRef = useRef(null);
  const videoOptionsRef = useRef(null);
  const peerRef = useRef(null);
  const signalQueueRef = useRef([]);
  const connectedRef = useRef(false);
  const leavingRef = useRef(false);
  const statusRef = useRef(status);
  const durationIntervalRef = useRef(null);
  const connectionTimeoutRef = useRef(null);
  const pendingCleanupRef = useRef(null);
  statusRef.current = status;
  const selectedPreset = VIDEO_FILTERS.find((filter) => filter.id === selectedFilter) || VIDEO_FILTERS[0];
  videoOptionsRef.current = {
    filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) ${selectedPreset.css}`,
    background
  };

  useEffect(() => {
    setProfileImageFailed(false);
    setProfileImageLoaded(false);
  }, [peerProfile?.profile_image_url]);

  useEffect(() => {
    const peerId = peerProfile?.id;
    if (!peerId) {
      setFriendshipStatus('unknown');
      return undefined;
    }

    let active = true;
    setFriendshipStatus('checking');
    friendsAPI.checkFriendshipStatus(peerId)
      .then(({ data }) => {
        if (active) setFriendshipStatus(data.status || 'none');
      })
      .catch((friendshipError) => {
        console.error('Unable to check friendship status:', friendshipError);
        if (active) setFriendshipStatus('unknown');
      });

    return () => {
      active = false;
    };
  }, [peerProfile?.id]);

  useEffect(() => {
    setChatMessages([]);
    setChatOpen(false);
    setChatInput('');
    setChatError('');
    setSkipConfirmation(false);
    setPeerMuted(false);
    setPeerVideoOff(false);
    setConnectionRequested(false);
    setConnectionRejected(false);
    setIncomingConnectionRequest(false);
    setConnectionResponsePending(false);
  }, [callId]);

  useEffect(() => {
    if (!skipConfirmation) return undefined;
    const timeout = setTimeout(() => setSkipConfirmation(false), 5000);
    return () => clearTimeout(timeout);
  }, [skipConfirmation]);

  useEffect(() => {
    if (!videoEffectsRef.current) return;
    videoEffectsRef.current.setOptions(videoOptionsRef.current).then(() => {
      setEffectsError('');
    }).catch((effectsFailure) => {
      console.error('Unable to apply video effects:', effectsFailure);
      setEffectsError('Could not load background effects. Check your internet connection and try again.');
      setBackground(null);
    });
  }, [selectedFilter, brightness, contrast, saturation, background]);

  useEffect(() => {
    if (!localStreamRef.current || status === 'preparing' || status === 'error' || status === 'ended') return;
    getSocket().emit('call:media-state', { callId, muted: isMuted, videoOff: isVideoOff }, (response = {}) => {
      if (response.error) console.error('Unable to share call media state:', response.error);
    });
  }, [callId, isMuted, isVideoOff, status]);

  useEffect(() => () => {
    if (customBackgroundUrlRef.current) URL.revokeObjectURL(customBackgroundUrlRef.current);
  }, []);

  useEffect(() => {
    if (chatOpen) chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, chatOpen]);

  const releaseMedia = useCallback(() => {
    if (peerRef.current) {
      peerRef.current.destroy();
      peerRef.current = null;
    }

    videoEffectsRef.current?.stop();
    videoEffectsRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    sourceStreamRef.current?.getTracks().forEach((track) => track.stop());
    sourceStreamRef.current = null;
    setPendingCallStream(null);
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (durationIntervalRef.current) clearInterval(durationIntervalRef.current);
    if (connectionTimeoutRef.current) clearTimeout(connectionTimeoutRef.current);
  }, []);

  const leaveCall = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    try {
      getSocket().emit('call:end', { callId });
    } catch (socketError) {
      console.error('Unable to notify the other participant that the call ended:', socketError);
    }
    releaseMedia();
    navigate('/discover', { replace: true });
  }, [callId, navigate, releaseMedia]);

  const skipAndSearch = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    try {
      getSocket().emit('call:end', { callId, skipped: true });
    } catch (socketError) {
      console.error('Unable to notify the other participant that the call was skipped:', socketError);
    }
    releaseMedia();
    navigate('/discover', { replace: true, state: { autoStartSearch: true } });
  }, [callId, navigate, releaseMedia]);

  const handleSkipClick = () => {
    if (skipConfirmation) {
      skipAndSearch();
      return;
    }
    setSkipConfirmation(true);
  };

  useEffect(() => {
    let disposed = false;
    if (pendingCleanupRef.current) {
      clearTimeout(pendingCleanupRef.current);
      pendingCleanupRef.current = null;
    }

    const socket = getSocket();

    const handleCallReady = ({ initiatorId } = {}) => {
      if (disposed || !localStreamRef.current || peerRef.current) return;

      setStatus('connecting');
      const peer = new Peer({
        initiator: initiatorId === user?.id,
        stream: localStreamRef.current,
        trickle: true,
        config: {
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        }
      });
      peerRef.current = peer;

      peer.on('signal', (signal) => {
        socket.emit('call:signal', { callId, signal });
      });

      peer.on('stream', (remoteStream) => {
        if (disposed) return;
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;

        const videoTracks = remoteStream.getVideoTracks();
        setRemoteVideoReady(videoTracks.some((track) => !track.muted));
        videoTracks.forEach((track) => {
          track.addEventListener('unmute', () => {
            if (!disposed) setRemoteVideoReady(true);
          });
          track.addEventListener('mute', () => {
            if (!disposed) setRemoteVideoReady(false);
          });
        });
      });

      peer.on('connect', () => {
        if (disposed || connectedRef.current) return;
        connectedRef.current = true;
        setStatus('connected');
        socket.emit('call:connected', { callId });
        durationIntervalRef.current = setInterval(() => {
          setCallDuration((seconds) => seconds + 1);
        }, 1000);
        if (connectionTimeoutRef.current) clearTimeout(connectionTimeoutRef.current);
      });

      peer.on('error', (peerError) => {
        if (disposed) return;
        console.error('WebRTC peer error:', peerError);
        setError('The video connection could not be established. Check your network and try again.');
        setStatus('error');
      });

      for (const signal of signalQueueRef.current) peer.signal(signal);
      signalQueueRef.current = [];
    };

    const handleSignal = ({ signal } = {}) => {
      if (!signal || disposed) return;
      if (peerRef.current) peerRef.current.signal(signal);
      else signalQueueRef.current.push(signal);
    };

    const handleCallEnded = ({ reason } = {}) => {
      if (disposed || leavingRef.current) return;
      leavingRef.current = true;
      setRemoteVideoReady(false);
      releaseMedia();
      setStatus('ended');
      navigate('/discover', {
        replace: true,
        state: reason === 'skipped' ? { autoStartSearch: true } : undefined
      });
    };

    const handleCallError = ({ error: message } = {}) => {
      if (disposed) return;
      setError(message || 'The call could not be completed.');
      setStatus('error');
    };

    const handleCallChatMessage = (message) => {
      if (message?.callId !== callId || !message.id || disposed) return;
      setChatMessages((currentMessages) => currentMessages.some((item) => item.id === message.id)
        ? currentMessages
        : [...currentMessages, message]);
    };

    const handlePeerMediaState = ({ callId: incomingCallId, muted, videoOff } = {}) => {
      if (incomingCallId !== callId) return;
      if (typeof muted === 'boolean') setPeerMuted(muted);
      if (typeof videoOff === 'boolean') setPeerVideoOff(videoOff);
    };

    const handleConnectionPending = () => setConnectionRequested(true);
    const handlePeerConnectionRequest = ({ callId: incomingCallId } = {}) => {
      if (incomingCallId === callId) setIncomingConnectionRequest(true);
    };
    const handleConnectionRejected = ({ callId: incomingCallId } = {}) => {
      if (incomingCallId !== callId) return;
      setConnectionRequested(false);
      setConnectionRejected(true);
    };
    const handleConnectedAsFriends = () => {
      setConnectedAsFriends(true);
      setFriendshipStatus('accepted');
      setConnectionRequested(false);
      setIncomingConnectionRequest(false);
    };
    const handleConnectionFailed = () => {
      setConnectionRequested(false);
      setIncomingConnectionRequest(false);
      setError('Your connection request could not be completed. You can try again later.');
    };

    socket.on('call:ready', handleCallReady);
    socket.on('call:signal', handleSignal);
    socket.on('call:ended', handleCallEnded);
    socket.on('call:error', handleCallError);
    socket.on('call:chat:message', handleCallChatMessage);
    socket.on('call:peer-media-state', handlePeerMediaState);
    socket.on('call:connect-pending', handleConnectionPending);
    socket.on('call:connect-requested', handlePeerConnectionRequest);
    socket.on('call:connect-rejected', handleConnectionRejected);
    socket.on('call:auto-friended', handleConnectedAsFriends);
    socket.on('call:connect-failed', handleConnectionFailed);

    const joinCall = async () => {
      try {
        setStatus('preparing');
        setRemoteVideoReady(false);
        let stream = localStreamRef.current;
        if (!stream || stream.getTracks().every((track) => track.readyState === 'ended')) {
          let sourceStream = sourceStreamRef.current || takePendingCallStream();
          if (!sourceStream || sourceStream.getTracks().every((track) => track.readyState === 'ended')) {
            sourceStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          }
          sourceStreamRef.current = sourceStream;
          const effects = await createVideoEffects(sourceStream, videoOptionsRef.current);
          if (disposed) {
            effects.stop();
            return;
          }
          videoEffectsRef.current = effects;
          stream = effects.stream;
        }
        localStreamRef.current = stream;
        if (disposed) return;

        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
        setStatus('waiting');

        socket.timeout(10000).emit('call:join', { callId }, (timeoutError, response) => {
          if (disposed) return;
          if (timeoutError || response?.error) {
            setError(response?.error || 'The call server did not respond. Please try again.');
            setStatus('error');
            return;
          }

          if (response.peer) setPeerProfile(response.peer);
          setPeerMuted(response.peerMediaState?.muted === true);
          setPeerVideoOff(response.peerMediaState?.videoOff === true);
          connectionTimeoutRef.current = setTimeout(() => {
            if (!connectedRef.current && !disposed) {
              setError('The other person could not connect. You can try another match.');
              setStatus('error');
            }
          }, 30000);
        });
      } catch (mediaError) {
        if (disposed) return;
        console.error('Failed to initialize call media:', mediaError);
        setError(
          mediaError.name === 'NotAllowedError' || mediaError.name === 'PermissionDeniedError'
            ? 'Camera and microphone access was denied. Allow access in your browser to continue.'
            : 'Could not access your camera or microphone. Check your device and try again.'
        );
        setStatus('error');
      }
    };

    joinCall();

    const trapBrowserBack = () => {
      window.history.pushState({ callGuard: true }, '', window.location.href);
    };
    trapBrowserBack();

    const handlePopState = () => {
      if (window.confirm('Leave this video chat? Your call will end.')) {
        leaveCall();
      } else {
        navigate(`/call/${callId}`, { replace: true });
      }
    };
    const handleBeforeUnload = (event) => {
      if (statusRef.current === 'connected' || statusRef.current === 'connecting' || statusRef.current === 'waiting') {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      disposed = true;
      socket.off('call:ready', handleCallReady);
      socket.off('call:signal', handleSignal);
      socket.off('call:ended', handleCallEnded);
      socket.off('call:error', handleCallError);
      socket.off('call:chat:message', handleCallChatMessage);
      socket.off('call:peer-media-state', handlePeerMediaState);
      socket.off('call:connect-pending', handleConnectionPending);
      socket.off('call:connect-requested', handlePeerConnectionRequest);
      socket.off('call:connect-rejected', handleConnectionRejected);
      socket.off('call:auto-friended', handleConnectedAsFriends);
      socket.off('call:connect-failed', handleConnectionFailed);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (connectionTimeoutRef.current) clearTimeout(connectionTimeoutRef.current);
      if (durationIntervalRef.current) clearInterval(durationIntervalRef.current);

      // Deferring cleanup prevents React StrictMode's development-only effect
      // replay from stopping the stream before the second effect can reuse it.
      pendingCleanupRef.current = setTimeout(() => {
        releaseMedia();
        pendingCleanupRef.current = null;
      }, 0);
    };
  }, [callId, leaveCall, navigate, releaseMedia, user?.id]);

  const toggleMute = () => {
    const tracks = localStreamRef.current?.getAudioTracks() || [];
    if (!tracks.length) return;
    tracks.forEach((track) => {
      track.enabled = !track.enabled;
    });
    setIsMuted((muted) => !muted);
  };

  const toggleVideo = () => {
    const tracks = [
      ...(localStreamRef.current?.getVideoTracks() || []),
      ...(sourceStreamRef.current?.getVideoTracks() || [])
    ];
    if (!tracks.length) return;
    tracks.forEach((track) => {
      track.enabled = !track.enabled;
    });
    setIsVideoOff((disabled) => !disabled);
  };

  const clearCustomBackgroundUrl = () => {
    if (!customBackgroundUrlRef.current) return;
    URL.revokeObjectURL(customBackgroundUrlRef.current);
    customBackgroundUrlRef.current = null;
  };

  const handleBackgroundUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setEffectsError('Choose an image file for your background.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setEffectsError('Background images must be 8 MB or smaller.');
      return;
    }

    const imageUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      if (customBackgroundUrlRef.current) URL.revokeObjectURL(customBackgroundUrlRef.current);
      customBackgroundUrlRef.current = imageUrl;
      setEffectsError('');
      setBackground({ type: 'image', image });
    };
    image.onerror = () => {
      URL.revokeObjectURL(imageUrl);
      setEffectsError('Could not read that image. Choose a different file.');
    };
    image.src = imageUrl;
  };

  const requestConnection = () => {
    if (connectionRequested || connectedAsFriends || connectionRejected || friendshipStatus === 'accepted') return;
    setConnectionRejected(false);
    getSocket().emit('call:connect-request', { callId });
  };

  const respondToConnectionRequest = (decision) => {
    if (!incomingConnectionRequest || connectionResponsePending) return;
    setConnectionResponsePending(true);
    getSocket().timeout(10000).emit('call:connect-response', { callId, decision }, (timeoutError, response) => {
      setConnectionResponsePending(false);
      if (timeoutError || response?.error) {
        setError(response?.error || 'The response timed out. Please try again.');
        return;
      }
      setIncomingConnectionRequest(false);
    });
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    return `${minutes.toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
  };

  const sendCallMessage = (event) => {
    event.preventDefault();
    const content = chatInput.trim();
    if (!content || status !== 'connected' || chatSending) return;

    setChatSending(true);
    setChatError('');
    try {
      getSocket().timeout(10000).emit('call:chat:send', { callId, content }, (timeoutError, response) => {
        setChatSending(false);
        if (timeoutError || response?.error) {
          setChatError(response?.error || 'Message delivery timed out. Please try again.');
          return;
        }
        setChatInput('');
      });
    } catch (sendError) {
      console.error('Unable to send call chat message:', sendError);
      setChatSending(false);
      setChatError('Could not send your message. Check your connection and try again.');
    }
  };

  const formatMessageTime = (createdAt) => new Date(createdAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-gradient-to-br from-[#17191c] via-dark-bg to-[#101214] p-3 sm:p-5 lg:p-6">
      <header className="relative z-10 mx-auto mb-4 flex w-full max-w-[1800px] items-center justify-between gap-4 px-1 sm:px-2">
        <div>
          <p className="mb-1 text-[10px] font-medium uppercase tracking-[0.18em] text-gray-500">A private conversation</p>
          <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
            {peerProfile?.username ? `Talking with ${peerProfile.username}` : 'Talking with a new person'}
          </h1>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs text-gray-300 backdrop-blur-xl sm:px-4 sm:text-sm">
          <span className={`h-1.5 w-1.5 rounded-full ${status === 'connected' ? 'bg-accent-green' : 'bg-gray-400'}`} />
          {status === 'connected' ? formatTime(callDuration) : status === 'waiting' ? 'Waiting for partner…' : status === 'connecting' ? 'Connecting…' : 'Getting ready…'}
        </div>
      </header>

      <div className={`mx-auto flex w-full max-w-[1800px] flex-1 gap-4 ${chatOpen ? 'min-h-[75vh] flex-col md:min-h-[65vh] md:flex-row' : 'min-h-[52vh]'}`}>
      <main className={`relative flex min-w-0 flex-1 items-center justify-center overflow-hidden rounded-[1.75rem] border border-white/10 bg-gradient-to-br from-[#1b1e22] to-[#101214] shadow-2xl shadow-black/30 ${
        chatOpen ? 'min-h-[40vh] md:min-h-0' : 'min-h-[52vh] sm:min-h-[60vh]'
      }`}>
        {!remoteVideoReady && (
          <div className="absolute inset-0 z-0 flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-dark-card via-dark-bg to-dark-card px-6 text-center">
            {peerProfile?.profile_image_url && !profileImageFailed && (
              <>
                <img
                  src={peerProfile.profile_image_url}
                  alt=""
                  className="absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-xl"
                />
                <div className="absolute inset-0 bg-dark-bg/60" />
              </>
            )}
            {(!peerProfile?.profile_image_url || profileImageFailed || !profileImageLoaded) && (
              <div className="relative mb-5 flex h-32 w-32 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-5xl font-semibold text-white shadow-2xl backdrop-blur-xl sm:h-40 sm:w-40">
                {peerProfile?.username?.[0]?.toUpperCase() || '?'}
              </div>
            )}
            {peerProfile?.profile_image_url && !profileImageFailed && (
              <img
                src={peerProfile.profile_image_url}
                alt={`${peerProfile.username || 'Your match'}'s profile`}
                onLoad={() => setProfileImageLoaded(true)}
                onError={() => setProfileImageFailed(true)}
                className={`relative mb-5 h-32 w-32 rounded-full border-4 border-white/20 object-cover shadow-2xl transition-opacity sm:h-40 sm:w-40 ${
                  profileImageLoaded ? 'opacity-100' : 'absolute opacity-0'
                }`}
              />
            )}
            <p className="relative text-xl font-semibold text-white">
              {peerProfile?.username || 'Your match'}
            </p>
            <p className="relative mt-2 text-sm text-gray-300">
              {status === 'waiting' ? 'Waiting for their camera…' : 'Connecting your video chat…'}
            </p>
          </div>
        )}
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          onPlaying={() => setRemoteVideoReady(true)}
          onWaiting={() => setRemoteVideoReady(false)}
          className={`absolute inset-0 z-10 h-full w-full bg-dark-bg object-contain transition-opacity duration-300 ${
            remoteVideoReady ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        />
        {status !== 'connected' && (
          <div className={`absolute inset-0 z-20 flex flex-col items-center justify-center rounded-3xl px-6 text-center ${
            status === 'error' ? 'bg-dark-card/95' : 'bg-dark-card/35'
          }`}>
            {status === 'error' ? (
              <>
                <VideoOff className="mb-4 h-12 w-12 text-accent-red" />
                <h2 className="text-xl font-semibold text-white">Call not connected</h2>
                <p role="alert" className="mt-2 max-w-md text-sm text-gray-400">{error}</p>
                <button onClick={leaveCall} className="btn btn-primary mt-6">Find someone else</button>
              </>
            ) : (
              <>
                <Loader2 className="mb-4 h-10 w-10 animate-spin text-primary" />
                <h2 className="text-xl font-semibold text-white">
                  {status === 'waiting' ? 'Waiting for the other person' : 'Connecting your video chat'}
                </h2>
                <p className="mt-2 text-sm text-gray-400">
                  {peerProfile?.username ? `Your conversation with ${peerProfile.username} is getting ready.` : 'Your camera is private until the call connects.'}
                </p>
              </>
            )}
          </div>
        )}

        <div className="absolute right-3 top-3 z-30 h-24 w-36 overflow-hidden rounded-2xl border border-white/20 bg-dark-bg shadow-xl sm:right-5 sm:top-5 sm:h-40 sm:w-56">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-cover mirror ${isVideoOff ? 'invisible' : ''}`}
          />
          {isVideoOff && (
            <div className="absolute inset-0 flex items-center justify-center text-gray-400">
              <VideoOff className="h-7 w-7" />
            </div>
          )}
        </div>

        {(friendshipStatus === 'accepted' || connectedAsFriends) && (
          <div role="status" className="absolute left-4 top-4 z-30 rounded-full bg-accent-green/20 px-4 py-2 text-sm text-accent-green">
            {connectedAsFriends ? 'You are now friends' : 'You’re already friends'}
          </div>
        )}
        {incomingConnectionRequest && !connectedAsFriends && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="call-friend-request-title"
              className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#191c20] p-5 text-center shadow-2xl sm:p-6"
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-primary/25 bg-primary/15 text-primary-light">
                <UserPlus className="h-6 w-6" />
              </div>
              <h2 id="call-friend-request-title" className="text-lg font-semibold text-white">
                Friend request
              </h2>
              <p className="mt-2 text-sm leading-6 text-gray-300">
                {peerProfile?.username || 'Your match'} wants to add you as a friend.
              </p>
              <div className="mt-5 flex gap-3">
                <button
                  type="button"
                  onClick={() => respondToConnectionRequest('reject')}
                  disabled={connectionResponsePending}
                  className="btn btn-secondary flex-1 justify-center disabled:opacity-50"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => respondToConnectionRequest('accept')}
                  disabled={connectionResponsePending}
                  className="btn btn-primary flex-1 justify-center disabled:opacity-50"
                >
                  {connectionResponsePending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  Accept
                </button>
              </div>
            </section>
          </div>
        )}
        {(peerMuted || peerVideoOff) && (
          <div
            role="status"
            aria-label={[
              peerMuted ? 'Your match is muted' : '',
              peerVideoOff ? 'Your match camera is off' : ''
            ].filter(Boolean).join('. ')}
            className="absolute bottom-4 left-4 z-30 flex flex-wrap gap-2"
          >
            {peerMuted && (
              <span className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-3 py-2 text-xs font-medium text-white backdrop-blur-xl">
                <MicOff className="h-4 w-4" />
                Muted
              </span>
            )}
            {peerVideoOff && (
              <span className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-3 py-2 text-xs font-medium text-white backdrop-blur-xl">
                <VideoOff className="h-4 w-4" />
                Camera off
              </span>
            )}
          </div>
        )}
        {effectsOpen && status === 'connected' && (
          <section aria-label="Video effects" className="absolute bottom-4 left-4 top-16 z-40 flex w-[min(22rem,calc(100%-2rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#15171a]/95 shadow-2xl backdrop-blur-2xl">
            <header className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Video effects</h2>
                <p className="mt-0.5 text-[11px] text-gray-400">Applied to your live video</p>
              </div>
              <button
                type="button"
                onClick={() => setEffectsOpen(false)}
                aria-label="Close video effects"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
              <div>
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-400">Looks</h3>
                <div className="grid grid-cols-3 gap-2">
                  {VIDEO_FILTERS.map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setSelectedFilter(filter.id)}
                      aria-pressed={selectedFilter === filter.id}
                      className={`rounded-lg border px-2 py-2 text-xs transition ${
                        selectedFilter === filter.id
                          ? 'border-primary/60 bg-primary/15 text-white'
                          : 'border-white/10 bg-white/[0.03] text-gray-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-medium uppercase tracking-wide text-gray-400">Adjust</h3>
                {[
                  ['Brightness', brightness, setBrightness],
                  ['Contrast', contrast, setContrast],
                  ['Saturation', saturation, setSaturation]
                ].map(([label, value, setter]) => (
                  <label key={label} className="block">
                    <span className="mb-1.5 flex justify-between text-xs text-gray-300">
                      <span>{label}</span>
                      <span className="text-gray-500">{value}%</span>
                    </span>
                    <input
                      type="range"
                      min="50"
                      max="150"
                      step="1"
                      value={value}
                      onChange={(event) => setter(Number(event.target.value))}
                      className="w-full accent-primary"
                    />
                  </label>
                ))}
              </div>

              <div>
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-400">Background</h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      clearCustomBackgroundUrl();
                      setBackground(null);
                    }}
                    aria-pressed={!background}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      !background ? 'border-primary/60 bg-primary/15 text-white' : 'border-white/10 text-gray-300'
                    }`}
                  >
                    Original
                  </button>
                  {VIRTUAL_BACKGROUNDS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        clearCustomBackgroundUrl();
                        setBackground({ type: 'preset', id: preset.id });
                      }}
                      aria-pressed={background?.id === preset.id}
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        background?.id === preset.id ? 'border-primary/60 text-white' : 'border-white/10 text-gray-300'
                      }`}
                      style={{
                        background: preset.id === 'studio'
                          ? 'linear-gradient(120deg, #303946, #101820)'
                          : preset.id === 'sunset'
                            ? 'linear-gradient(120deg, #ed9a76, #563c68)'
                            : preset.id === 'aurora'
                              ? 'linear-gradient(120deg, #59b6a2, #24345c)'
                              : 'linear-gradient(120deg, #d7dce2, #858e9a)'
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => backgroundInputRef.current?.click()}
                    className="col-span-2 flex items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 px-3 py-2.5 text-xs text-gray-300 hover:bg-white/[0.06]"
                  >
                    <ImagePlus className="h-4 w-4" />
                    Upload your background
                  </button>
                  <input
                    ref={backgroundInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleBackgroundUpload}
                    className="hidden"
                    aria-label="Upload a custom video background"
                  />
                </div>
                <p className="mt-2 text-[11px] text-gray-500">Images stay on your device. Maximum size: 8 MB.</p>
              </div>
              {effectsError && (
                <p role="alert" className="rounded-lg border border-accent-red/30 bg-accent-red/10 p-2.5 text-xs text-red-200">
                  {effectsError}
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  clearCustomBackgroundUrl();
                  setSelectedFilter('original');
                  setBrightness(100);
                  setContrast(100);
                  setSaturation(100);
                  setBackground(null);
                }}
                className="w-full rounded-lg border border-white/10 py-2 text-xs text-gray-300 hover:bg-white/[0.06]"
              >
                Reset effects
              </button>
            </div>
          </section>
        )}
      </main>
      {chatOpen && (
        <aside className="flex min-h-[35vh] flex-1 flex-col overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#191c20]/85 shadow-2xl shadow-black/20 backdrop-blur-2xl md:min-h-0 md:w-[320px] md:flex-none lg:w-[360px]">
          <header className="flex shrink-0 items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-white/[0.08]">
              {peerProfile?.profile_image_url ? (
                <img src={peerProfile.profile_image_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="font-medium text-white">{peerProfile?.username?.[0]?.toUpperCase() || '?'}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{peerProfile?.username || 'Your match'}</p>
              <p className="mt-0.5 text-xs text-gray-500">Private chat · disappears when the call ends</p>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Close chat"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gray-400 transition hover:bg-white/[0.07] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-live="polite" aria-label="Call messages">
            {chatMessages.length === 0 ? (
              <div className="flex h-full min-h-32 flex-col items-center justify-center px-4 text-center">
                <MessageCircle className="mb-3 h-7 w-7 text-gray-500" />
                <p className="text-sm font-medium text-gray-300">Say hello</p>
                <p className="mt-1 text-xs leading-5 text-gray-500">Messages here are only available during this call.</p>
              </div>
            ) : (
              chatMessages.map((message) => {
                const isOwnMessage = message.senderId === user?.id;
                return (
                  <div key={message.id} className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 ${
                      isOwnMessage
                        ? 'bg-white text-[#151719]'
                        : 'border border-white/[0.08] bg-white/[0.055] text-gray-100'
                    }`}>
                      {!isOwnMessage && (
                        <p className="mb-1 text-[11px] font-medium text-gray-400">{message.senderName || peerProfile?.username}</p>
                      )}
                      <p className="break-words text-sm leading-5">{message.content}</p>
                      <p className={`mt-1 text-right text-[10px] ${isOwnMessage ? 'text-gray-600' : 'text-gray-500'}`}>
                        {formatMessageTime(message.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatMessagesEndRef} />
          </div>

          <form onSubmit={sendCallMessage} className="shrink-0 border-t border-white/[0.08] p-3">
            {chatError && <p role="alert" className="mb-2 text-xs text-red-300">{chatError}</p>}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(event) => setChatInput(event.target.value)}
                maxLength={2000}
                placeholder="Write a message…"
                aria-label="Write a message"
                disabled={status !== 'connected' || chatSending}
                className="input min-w-0 flex-1 !py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || status !== 'connected' || chatSending}
                aria-label="Send message"
                className="btn btn-primary h-11 w-11 shrink-0 !p-0"
              >
                {chatSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
          </form>
        </aside>
      )}
      </div>

      {error && status !== 'error' && (
        <div role="alert" className="mx-auto mt-3 max-w-2xl rounded-xl border border-accent-red/30 bg-accent-red/10 p-3 text-center text-sm text-red-200">
          {error}
        </div>
      )}

      <footer className="relative z-10 mx-auto mt-4 flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/[0.09] bg-[#191c20]/75 p-2.5 shadow-2xl backdrop-blur-2xl sm:gap-3 sm:p-3">
        <div role="group" aria-label="Microphone and camera controls" className="flex items-center gap-2 rounded-full border border-white/[0.06] bg-white/[0.035] p-1">
          <button
            type="button"
            onClick={toggleMute}
            disabled={!localStreamRef.current}
            aria-label={isMuted ? 'Turn microphone on' : 'Mute microphone'}
            className={`flex h-14 w-14 items-center justify-center rounded-full transition ${isMuted ? 'bg-accent-red' : 'bg-dark-hover hover:bg-dark-border'}`}
          >
            {isMuted ? <MicOff className="h-6 w-6 text-white" /> : <Mic className="h-6 w-6 text-white" />}
          </button>
          <button
            type="button"
            onClick={toggleVideo}
            disabled={!localStreamRef.current}
            aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
            className={`flex h-14 w-14 items-center justify-center rounded-full transition ${isVideoOff ? 'bg-accent-red' : 'bg-dark-hover hover:bg-dark-border'}`}
          >
            {isVideoOff ? <VideoOff className="h-6 w-6 text-white" /> : <Video className="h-6 w-6 text-white" />}
          </button>
        </div>
        <button
          type="button"
          onClick={leaveCall}
          aria-label="End video chat"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-accent-red shadow-lg shadow-accent-red/30 transition hover:bg-red-600"
        >
          <PhoneOff className="h-7 w-7 text-white" />
        </button>
        {status === 'connected' && (
          <button
            type="button"
            onClick={handleSkipClick}
            aria-label={skipConfirmation ? 'Confirm skip and search again' : 'Skip and search again'}
            aria-pressed={skipConfirmation}
            className={`btn btn-secondary flex h-14 items-center gap-2 !px-4 ${
              skipConfirmation ? '!border-accent-red/40 !text-red-200' : ''
            }`}
          >
            {skipConfirmation ? <Check className="h-5 w-5" /> : <SkipForward className="h-5 w-5" />}
            <span>{skipConfirmation ? 'Confirm skip' : 'Skip'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setEffectsOpen((open) => !open)}
          disabled={status !== 'connected'}
          aria-label={effectsOpen ? 'Close video effects' : 'Open video effects'}
          aria-expanded={effectsOpen}
          className={`btn btn-secondary flex items-center gap-2 !px-3 ${effectsOpen ? 'border-white/20 bg-white/[0.12] text-white' : ''}`}
        >
          <SlidersHorizontal className="h-5 w-5" />
          <span className="hidden sm:inline">Effects</span>
        </button>
        <button
          type="button"
          onClick={() => setChatOpen((open) => !open)}
          disabled={status !== 'connected'}
          aria-label={chatOpen ? 'Close messages panel' : 'Open messages panel'}
          aria-expanded={chatOpen}
          className={`btn btn-secondary flex items-center gap-2 !px-3 ${chatOpen ? 'border-white/20 bg-white/[0.12] text-white' : ''}`}
        >
          <MessageCircle className="h-5 w-5" />
          <span className="hidden sm:inline">{chatOpen ? 'Chat open' : 'Messages'}</span>
          {chatMessages.length > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/10 px-1 text-[10px]">
              {chatMessages.length}
            </span>
          )}
        </button>
        {friendshipStatus === 'accepted' || connectedAsFriends ? (
          <button type="button" disabled className="btn btn-secondary flex items-center gap-2 !border-accent-green/20 !text-accent-green">
            <Check className="h-5 w-5" />
            Already friends
          </button>
        ) : friendshipStatus === 'pending' || connectionRequested ? (
          <button type="button" disabled className="btn btn-secondary flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Request pending
          </button>
        ) : connectionRejected ? (
          <button type="button" disabled className="btn btn-secondary flex items-center gap-2">
            <X className="h-5 w-5" />
            Request declined
          </button>
        ) : friendshipStatus === 'blocked' ? (
          <button type="button" disabled className="btn btn-secondary flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Unavailable
          </button>
        ) : friendshipStatus === 'checking' ? (
          <button type="button" disabled className="btn btn-secondary flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Checking…
          </button>
        ) : friendshipStatus === 'unknown' ? (
          <span role="status" className="px-2 text-xs text-gray-400">Couldn’t verify friendship status</span>
        ) : (
          <button
            type="button"
            onClick={requestConnection}
            disabled={status !== 'connected'}
            className="btn btn-secondary flex items-center gap-2 disabled:opacity-50"
          >
            <UserPlus className="h-5 w-5" />
            Add friend
          </button>
        )}
      </footer>
      {connectionRequested && !connectedAsFriends && (
        <p className="pb-2 text-center text-xs text-gray-400">You’ll become friends only if they choose to connect too.</p>
      )}
    </div>
  );
};

export default VideoCall;
