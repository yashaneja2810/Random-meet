import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Loader2, RotateCcw, Save, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { userAPI } from '../utils/api';

const Profile = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, updateUser } = useAuthStore();
  const [formData, setFormData] = useState({
    username: user?.username || '',
    bio: user?.bio || '',
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [capturedImage, setCapturedImage] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const cameraStreamRef = useRef(null);
  const cameraVideoRef = useRef(null);

  useEffect(() => {
    if (cameraActive && cameraVideoRef.current && cameraStreamRef.current) {
      cameraVideoRef.current.srcObject = cameraStreamRef.current;
    }
  }, [cameraActive]);

  useEffect(() => () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setMessage({ type: '', text: '' });
  };

  const stopCamera = () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
    setCameraActive(false);
    setCameraReady(false);
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage({
        type: 'error',
        text: 'Camera access is unavailable. Use a supported browser and a secure connection.',
      });
      return;
    }

    setMessage({ type: '', text: '' });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'user' } },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setCameraReady(false);
      setCameraActive(true);
    } catch (cameraError) {
      console.error('Unable to access the camera:', cameraError);
      setMessage({
        type: 'error',
        text: cameraError.name === 'NotAllowedError' || cameraError.name === 'PermissionDeniedError'
          ? 'Camera permission is needed to take a profile photo.'
          : 'Could not start your camera. Check that it is connected and try again.',
      });
    }
  };

  const capturePhoto = () => {
    const video = cameraVideoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      setMessage({ type: 'error', text: 'Your camera is still starting. Please try again in a moment.' });
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) {
      setMessage({ type: 'error', text: 'Could not capture an image from your camera.' });
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    setCapturedImage(canvas.toDataURL('image/jpeg', 0.9));
    setMessage({ type: '', text: '' });
    stopCamera();
  };

  const uploadCapturedPhoto = async () => {
    if (!capturedImage || uploading) return;

    setUploading(true);
    setMessage({ type: '', text: '' });
    try {
      const { data } = await userAPI.uploadAvatar({
        imageData: capturedImage,
        fileName: 'profile-photo.jpeg',
      });
      updateUser(data.user);
      if (location.state?.requireProfilePhoto === true && data.user.profile_image_url) {
        navigate('/discover', { replace: true });
        return;
      }
      setMessage({ type: 'success', text: 'Profile image updated!' });
      setCapturedImage('');
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to upload image',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      const { data } = await userAPI.updateProfile(formData);
      updateUser(data.user);
      setMessage({ type: 'success', text: 'Profile updated successfully!' });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to update profile',
      });
    } finally {
      setSaving(false);
    }
  };

  const photoRequired = location.state?.requireProfilePhoto === true;

  return (
    <div className="page-shell max-w-4xl">
      {photoRequired && (
        <div role="status" className="mb-6 rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm leading-6 text-primary-light">
          Take and save a profile photo with your camera before you can discover people. Your photo is required to start matching.
        </div>
      )}
      {/* Header */}
      <div className="page-heading">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-gray-500">Make it yours</p>
        <h1>Your profile</h1>
        <p>A few details help make every introduction feel a little more personal.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Image Card */}
        <div className="card">
          <div className="mb-5 flex items-center gap-2">
            <Camera className="h-4 w-4 text-gray-300" />
            <h3 className="text-sm font-medium text-gray-200">Profile photo</h3>
          </div>

          <div className="flex flex-col items-center">
            <div className="relative mb-4 aspect-[4/3] w-full max-w-[280px] overflow-hidden rounded-2xl border border-white/10 bg-black/20">
              {cameraActive ? (
                <>
                  <video
                    ref={cameraVideoRef}
                    autoPlay
                    playsInline
                    muted
                    onCanPlay={() => setCameraReady(true)}
                    className="h-full w-full object-cover"
                  />
                  {!cameraReady && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-dark-card/90 text-sm text-gray-400">
                      <Loader2 className="h-6 w-6 animate-spin" />
                      Starting camera…
                    </div>
                  )}
                  <span className="absolute left-3 top-3 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1.5 text-[11px] text-white backdrop-blur">
                    <span className="status-online h-1.5 w-1.5" />
                    Live camera
                  </span>
                </>
              ) : capturedImage ? (
                <img
                  src={capturedImage}
                  alt="Preview of your new profile photo"
                  className="h-full w-full object-cover"
                />
              ) : user?.profile_image_url ? (
                <img
                  src={user.profile_image_url}
                  alt={user.username}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-white/[0.08] to-transparent">
                  <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-2xl font-semibold text-white">
                    {user?.username?.[0]?.toUpperCase() || '?'}
                  </div>
                  <span className="text-xs text-gray-500">No profile photo yet</span>
                </div>
              )}

              {uploading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/65 text-sm text-white backdrop-blur-sm">
                  <Loader2 className="h-7 w-7 animate-spin" />
                  Saving your photo…
                </div>
              )}
            </div>

            {cameraActive ? (
              <div className="grid w-full max-w-[280px] grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={capturePhoto}
                  disabled={!cameraReady || uploading || saving}
                  className="btn btn-primary !px-3"
                >
                  <Camera className="h-4 w-4" />
                  Capture
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  disabled={uploading || saving}
                  className="btn btn-secondary !px-3"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
              </div>
            ) : capturedImage ? (
              <div className="grid w-full max-w-[280px] grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={uploadCapturedPhoto}
                  disabled={uploading || saving}
                  className="btn btn-primary !px-3"
                >
                  <Check className="h-4 w-4" />
                  Use photo
                </button>
                <button
                  type="button"
                  onClick={startCamera}
                  disabled={uploading || saving}
                  className="btn btn-secondary !px-3"
                >
                  <RotateCcw className="h-4 w-4" />
                  Retake
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                disabled={uploading || saving}
                className="btn btn-secondary w-full max-w-[280px]"
              >
                {user?.profile_image_url ? <RotateCcw className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                {user?.profile_image_url ? 'Take a new photo' : 'Take a photo'}
              </button>
            )}

            <p className="mt-3 max-w-[280px] text-center text-xs leading-5 text-gray-500">
              Use your camera to take a fresh photo. You can retake it whenever you like.
            </p>
          </div>
        </div>

        {/* Profile Details Card */}
        <div className="lg:col-span-2 card">
          <h3 className="mb-5 text-sm font-medium text-gray-200">Personal details</h3>

          {message.text && (
            <div
              role="status"
              aria-live="polite"
              className={`mb-5 rounded-xl p-3.5 text-sm ${
                message.type === 'success'
                  ? 'bg-accent-green/10 border border-accent-green/30 text-accent-green'
                  : 'bg-accent-red/10 border border-accent-red/30 text-accent-red'
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Username
              </label>
              <input
                type="text"
                name="username"
                value={formData.username}
                onChange={handleChange}
                className="input"
                placeholder="Your username"
                disabled={saving || uploading}
              />
              <p className="text-xs text-gray-500 mt-1">
                3-50 characters, letters, numbers, and underscores only
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Bio
              </label>
              <textarea
                name="bio"
                value={formData.bio}
                onChange={handleChange}
                className="input resize-none"
                rows="4"
                placeholder="Tell people about yourself..."
                maxLength="500"
                disabled={saving || uploading}
              />
              <p className="text-xs text-gray-500 mt-1">
                {formData.bio.length}/500 characters
              </p>
            </div>

            <button
              type="submit"
              disabled={saving || uploading}
              className="btn btn-primary w-full flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Account Info */}
      <div className="card mt-6">
        <h3 className="text-lg font-semibold text-white mb-4">Account Information</h3>
        <div className="space-y-3">
          <div className="flex flex-wrap justify-between gap-2 border-b border-white/[0.07] py-3">
            <span className="text-gray-400">Account Created</span>
            <span className="text-white">
              {new Date(user?.created_at).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
          </div>
          <div className="flex flex-wrap justify-between gap-2 border-b border-white/[0.07] py-3">
            <span className="text-gray-400">Email</span>
            <span className="text-white">
              {user?.email || 'Not provided'}
            </span>
          </div>
          <div className="flex flex-wrap justify-between gap-2 py-3">
            <span className="text-gray-400">Account Status</span>
            <span className="text-accent-green flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-accent-green"></div>
              Active
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
