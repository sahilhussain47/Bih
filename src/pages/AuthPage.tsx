import { FormEvent, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, School, User } from 'lucide-react';
import { auth, isFirebaseConfigured } from '../lib/firebase';
import { createPlayerProfile } from '../lib/gameService';
import { AVATAR_PRESETS } from '../lib/avatars';
import { FirebaseHealth } from '../types/game';
import { ConfigNoticeBanner } from '../components/ConfigNoticeBanner';
import { PlayerAvatar } from '../components/PlayerAvatar';

interface AuthPageProps {
  initialMode?: 'login' | 'signup';
  needsProfileCompletion?: boolean;
  needsEmailVerification?: boolean;
  onBackToLanding: () => void;
  onAuthComplete: () => Promise<void>;
  health: FirebaseHealth | null;
}

export function AuthPage({
  initialMode = 'signup',
  needsProfileCompletion = false,
  needsEmailVerification = false,
  onBackToLanding,
  onAuthComplete,
  health,
}: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [collegeName, setCollegeName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(AVATAR_PRESETS[0].id);
  const [realName, setRealName] = useState('');
  const [showRealName, setShowRealName] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfoMessage(null);
    if (!isFirebaseConfigured) {
      setError('Firebase is not configured yet.');
      return;
    }
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      await onAuthComplete();
    } catch (err: any) {
      setError(err?.message || 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setError(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setInfoMessage('Verification email sent! Check your inbox, then click Refresh Status below.');
    } catch (err: any) {
      setError(err?.message || 'Could not send verification email.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setError(null);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      if (!auth.currentUser.emailVerified) {
        setError('Email is still not verified. Click the link in your inbox first.');
      } else {
        await onAuthComplete();
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to refresh verification status.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!isFirebaseConfigured) {
      setError('Firebase configuration is missing.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setInfoMessage('Password reset email sent! Check your inbox to reset your password.');
        setMode('login');
        return;
      }

      if (needsProfileCompletion && auth.currentUser) {
        await createPlayerProfile({
          uid: auth.currentUser.uid,
          email: auth.currentUser.email || '',
          username,
          collegeName,
          realName: realName.trim() || null,
          avatarUrl: avatarUrl.trim() || null,
          isPublic,
          showRealName,
        });
        await onAuthComplete();
        return;
      }

      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        await onAuthComplete();
        return;
      }

      // Email/Password Sign Up
      const cleanUser = username.trim();
      if (cleanUser.length < 3 || !/^[a-zA-Z0-9_]+$/.test(cleanUser)) {
        throw new Error('Username must be 3–24 characters using letters, numbers, or underscores.');
      }
      if (collegeName.trim().length < 2) {
        throw new Error('Please enter your college or university name.');
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters.');
      }

      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await sendEmailVerification(cred.user);

      // Complete profile immediately if provider verified the email.
      if (cred.user.emailVerified) {
        await createPlayerProfile({
          uid: cred.user.uid,
          email: cred.user.email || email.trim(),
          username: cleanUser,
          collegeName,
          realName: realName.trim() || null,
          avatarUrl: avatarUrl.trim() || null,
          isPublic,
          showRealName,
        });
      }
      setInfoMessage(
        'Account created! We sent a verification link to your email. Verify your email, then click "I Verified My Email" to finalize your player profile.'
      );
      await onAuthComplete();
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/operation-not-allowed') {
        setError(
          'Email/Password sign-in is not yet enabled in Firebase Console -> Authentication -> Sign-in method. Enable Email/Password there, or use Google Sign-In below.'
        );
      } else {
        setError(err?.message || 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen ambient-arena-bg text-[#F8FAFC] flex flex-col justify-center px-4 py-10">
      <div className="max-w-lg w-full mx-auto space-y-6">
        <button
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-[#F8FAFC] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to BisCasHer</span>
        </button>

        <ConfigNoticeBanner health={health} compact />

        <div className="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
          <span className="inline-block font-display font-bold text-lg tracking-tight bg-gradient-to-r from-[#8B5CF6] via-[#38BDF8] to-[#EC4899] bg-clip-text text-transparent">
            BisCasHer
          </span>
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {needsEmailVerification
                ? 'Verify Your Email Address'
                : needsProfileCompletion
                ? 'Finish Your Player Identity'
                : mode === 'signup'
                ? 'Join BisCasHer'
                : mode === 'reset'
                ? 'Reset Password'
                : 'Welcome Back'}
            </h1>
            <p className="text-sm text-[#A1A1AA]">
              {needsEmailVerification
                ? `We sent a verification link to ${auth.currentUser?.email}. Email verification is enforced by Firestore Security Rules.`
                : needsProfileCompletion
                ? 'Pick your unique campus handle. Email addresses are stored privately and never shown publicly.'
                : mode === 'signup'
                ? 'Register your unique handle with Firebase Auth to start earning verified BC points.'
                : mode === 'reset'
                ? 'Enter your email address to receive a Firebase password reset link.'
                : 'Sign in with your email and password or Google account.'}
            </p>
          </div>

          {!needsProfileCompletion && !needsEmailVerification && mode !== 'reset' && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#121225] border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#A1A1AA] hover:text-[#F8FAFC]'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#A1A1AA] hover:text-[#F8FAFC]'
                }`}
              >
                Log In
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl p-3.5 bg-[#EC4899]/10 border border-[#EC4899]/40 text-xs sm:text-sm text-[#F8FAFC]">
              {error}
            </div>
          )}

          {infoMessage && (
            <div className="rounded-xl p-3.5 bg-[#38BDF8]/10 border border-[#38BDF8]/40 text-xs sm:text-sm text-[#F8FAFC]">
              {infoMessage}
            </div>
          )}

          {needsEmailVerification ? (
            <div className="space-y-3">
              <button
                type="button"
                disabled={loading}
                onClick={handleRefreshVerification}
                className="w-full py-3 rounded-xl text-sm font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] text-white cursor-pointer"
              >
                {loading ? 'Checking...' : 'I Verified My Email — Continue'}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleResendVerification}
                className="w-full py-2.5 rounded-xl text-xs font-semibold bg-[#121225] border border-white/15 text-[#F8FAFC] hover:bg-white/10 cursor-pointer"
              >
                Resend Verification Email
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {(mode === 'signup' || needsProfileCompletion) && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#A1A1AA]" htmlFor="username">
                      Unique Username (Public Identity)
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3" />
                      <input
                        id="username"
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="e.g. Shadow_07"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] placeholder:text-[#A1A1AA]/50 focus:outline-none focus:border-[#8B5CF6]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#A1A1AA]" htmlFor="college">
                      College / University Name
                    </label>
                    <div className="relative">
                      <School className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3" />
                      <input
                        id="college"
                        type="text"
                        required
                        value={collegeName}
                        onChange={(e) => setCollegeName(e.target.value)}
                        placeholder="e.g. State Tech University"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] placeholder:text-[#A1A1AA]/50 focus:outline-none focus:border-[#8B5CF6]"
                      />
                    </div>
                  </div>
                </>
              )}

              {!needsProfileCompletion && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#A1A1AA]" htmlFor="email">
                    Email Address (Never Public)
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3" />
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@university.edu"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] placeholder:text-[#A1A1AA]/50 focus:outline-none focus:border-[#8B5CF6]"
                    />
                  </div>
                </div>
              )}

              {!needsProfileCompletion && mode !== 'reset' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[#A1A1AA]" htmlFor="password">
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('reset');
                          setError(null);
                        }}
                        className="text-xs text-[#38BDF8] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3" />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] placeholder:text-[#A1A1AA]/50 focus:outline-none focus:border-[#8B5CF6]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-2.5 text-[#A1A1AA] hover:text-[#F8FAFC] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {(mode === 'signup' || needsProfileCompletion) && (
                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#A1A1AA]" htmlFor="realName">
                        Real Name (Optional)
                      </label>
                      <input
                        id="realName"
                        type="text"
                        value={realName}
                        onChange={(e) => setRealName(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-3.5 py-2 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] placeholder:text-[#A1A1AA]/50 focus:outline-none focus:border-[#8B5CF6]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#A1A1AA]" htmlFor="avatarUrl">
                        Avatar URL or Preset
                      </label>
                      <input
                        id="avatarUrl"
                        type="text"
                        value={avatarUrl}
                        onChange={(e) => setAvatarUrl(e.target.value)}
                        placeholder="preset:violet or https://..."
                        className="w-full px-3.5 py-2 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] placeholder:text-[#A1A1AA]/50 focus:outline-none focus:border-[#8B5CF6]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <PlayerAvatar username={username || 'BC'} avatarUrl={avatarUrl || null} size="sm" />
                    <button
                      type="button"
                      onClick={() => setAvatarUrl('')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                        avatarUrl === ''
                          ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-[#F8FAFC]'
                          : 'bg-[#121225] border-white/10 text-[#A1A1AA] hover:text-[#F8FAFC]'
                      }`}
                    >
                      Initials
                    </button>
                    {AVATAR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setAvatarUrl(preset.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                          avatarUrl === preset.id
                            ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-[#F8FAFC]'
                            : 'bg-[#121225] border-white/10 text-[#A1A1AA] hover:text-[#F8FAFC]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      className="rounded accent-[#8B5CF6]"
                    />
                    <span>Show my profile and rank on the public leaderboard</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-xs text-[#A1A1AA] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showRealName}
                      onChange={(e) => setShowRealName(e.target.checked)}
                      className="rounded accent-[#8B5CF6]"
                    />
                    <span>Allow my optional real name to appear on my public profile</span>
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-semibold bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-60 text-white transition-colors cursor-pointer"
              >
                {loading
                  ? 'Processing...'
                  : mode === 'reset'
                  ? 'Send Password Reset Email'
                  : needsProfileCompletion
                  ? 'Save Player Profile'
                  : mode === 'signup'
                  ? 'Create Account & Enter Arena'
                  : 'Log In to BisCasHer'}
              </button>

              {mode === 'reset' && (
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-xs text-[#A1A1AA] hover:text-[#F8FAFC] cursor-pointer"
                >
                  Back to Login
                </button>
              )}

              {!needsProfileCompletion && mode !== 'reset' && (
                <div className="pt-3 border-t border-white/10">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogleSignIn}
                    className="w-full py-2.5 rounded-xl bg-[#121225] hover:bg-white/10 border border-white/15 text-xs font-semibold text-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    Continue with Google
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
