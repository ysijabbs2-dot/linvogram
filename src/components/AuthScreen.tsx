import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  sendEmailVerification
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, BACKEND_URL } from '../firebase';
import { Mail, Lock, User, AtSign, ShieldCheck, ArrowRight } from 'lucide-react';
import { UserProfile } from '../types';

interface Props {
  t: Record<string, string>;
  onReady: (profile: UserProfile) => void;
}

export const AuthScreen: React.FC<Props> = ({ t, onReady }) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'otp' | '2fa'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [otp, setOtp] = useState('');
  const [twoFaPin, setTwoFaPin] = useState('');
  const [pendingProfile, setPendingProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const ensureProfile = async (
    uid: string,
    userEmail: string,
    displayName?: string,
    customUsername?: string
  ): Promise<UserProfile> => {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const cleanUser = (customUsername || userEmail.split('@')[0])
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '');
    const profile: UserProfile = {
      uid,
      email: userEmail,
      name: displayName || cleanUser || 'Linvo User',
      username: cleanUser || `user_${uid.slice(0, 5)}`,
      bio: 'Hey there! I am using Linvogram.',
      isPremium: false,
      premiumExpiry: null,
      isVerified: false,
      isAdmin: false,
      isBanned: false,
      hideLastSeen: false,
      online: true,
      lastSeen: Date.now(),
      twoFactorEnabled: false,
      greetingEnabled: false,
      greetingText: 'Thanks for messaging! I will reply soon.',
      awayEnabled: false,
      awayText: 'I am currently away. Will get back to you shortly.',
      quickReplies: [],
      createdAt: Date.now()
    };
    await setDoc(ref, profile);
    return profile;
  };

  const handleFinish = (profile: UserProfile) => {
    if (profile.isBanned) {
      setError('Your account has been suspended by Admin.');
      return;
    }
    if (profile.twoFactorEnabled && profile.twoFactorPin) {
      setPendingProfile(profile);
      setMode('2fa');
      return;
    }
    onReady(profile);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await signInWithEmailAndPassword(auth, email.trim(), password);
        const profile = await ensureProfile(res.user.uid, res.user.email || email);
        handleFinish(profile);
      } else if (mode === 'signup') {
        if (!name.trim()) {
          setError('Please enter your name.');
          setLoading(false);
          return;
        }
        const res = await createUserWithEmailAndPassword(auth, email.trim(), password);
        try {
          await sendEmailVerification(res.user);
        } catch {
          // ignore if rate limited
        }
        const profile = await ensureProfile(res.user.uid, email.trim(), name.trim(), username.trim());
        handleFinish(profile);
      }
    } catch (err: any) {
      setError(err?.message?.replace('Firebase: ', '') || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    setError('');
    setInfo('');
    if (!email.trim().includes('@')) {
      setError('Enter a valid Gmail address.');
      return;
    }
    setLoading(true);
    try {
      if (BACKEND_URL) {
        const res = await fetch(`${BACKEND_URL}/api/send-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim() })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not send OTP');
        setInfo('6-digit OTP sent to your Gmail!');
      } else {
        setInfo('OTP backend will be connected in final step. Use Email/Password or Google for now.');
      }
      setMode('otp');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const profile = await ensureProfile(
        res.user.uid,
        res.user.email || '',
        res.user.displayName || undefined
      );
      handleFinish(profile);
    } catch (err: any) {
      setError(err?.message?.replace('Firebase: ', '') || 'Google login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingProfile) return;
    if (twoFaPin === pendingProfile.twoFactorPin) {
      onReady(pendingProfile);
    } else {
      setError('Wrong 2-Step Verification PIN.');
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#09090F] flex flex-col items-center justify-center p-5 relative overflow-hidden">
      <div className="absolute -top-24 -left-24 w-72 h-72 bg-[#7C3AED]/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-[#A855F7]/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-sm bg-[#12121D] border border-[#26263E] rounded-3xl p-6 shadow-2xl relative z-10">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-20 h-20 rounded-2xl overflow-hidden border border-[#7C3AED]/40 shadow-lg shadow-[#7C3AED]/20 mb-3 bg-black">
            <img src="/logo.jpg" alt="Linvogram" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">{t.loginTitle}</h1>
          <p className="text-xs text-[#9494B0] mt-1">{t.loginSub}</p>
        </div>

        {error && (
          <div className="mb-3 text-xs text-red-300 bg-red-500/15 border border-red-500/30 rounded-xl px-3 py-2">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-3 text-xs text-purple-200 bg-[#7C3AED]/15 border border-[#7C3AED]/30 rounded-xl px-3 py-2">
            {info}
          </div>
        )}

        {mode === '2fa' ? (
          <form onSubmit={handleVerify2FA} className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-[#A855F7] font-medium justify-center">
              <ShieldCheck size={18} /> Two-Step Verification
            </div>
            <input
              type="password"
              value={twoFaPin}
              onChange={(e) => setTwoFaPin(e.target.value)}
              placeholder="Enter your 2FA PIN"
              className="w-full bg-[#181827] border border-[#26263E] focus:border-[#7C3AED] rounded-xl px-4 py-3 text-sm outline-none text-center tracking-widest"
            />
            <button
              type="submit"
              className="w-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white font-semibold py-3 rounded-xl text-sm shadow-lg shadow-[#7C3AED]/30"
            >
              Unlock Linvogram
            </button>
          </form>
        ) : mode === 'otp' ? (
          <div className="space-y-3">
            <input
              type="text"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="6-digit Gmail OTP"
              className="w-full bg-[#181827] border border-[#26263E] focus:border-[#7C3AED] rounded-xl px-4 py-3 text-sm outline-none text-center tracking-[0.4em]"
            />
            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full bg-[#181827] border border-[#26263E] text-white py-2.5 rounded-xl text-sm"
            >
              Back to Email Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'signup' && (
              <>
                <div className="relative">
                  <User size={16} className="absolute left-3.5 top-3.5 text-[#9494B0]" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full Name"
                    className="w-full bg-[#181827] border border-[#26263E] focus:border-[#7C3AED] rounded-xl pl-10 pr-3 py-3 text-sm outline-none"
                    required
                  />
                </div>
                <div className="relative">
                  <AtSign size={16} className="absolute left-3.5 top-3.5 text-[#9494B0]" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="username (optional)"
                    className="w-full bg-[#181827] border border-[#26263E] focus:border-[#7C3AED] rounded-xl pl-10 pr-3 py-3 text-sm outline-none"
                  />
                </div>
              </>
            )}

            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-3.5 text-[#9494B0]" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Gmail address"
                className="w-full bg-[#181827] border border-[#26263E] focus:border-[#7C3AED] rounded-xl pl-10 pr-3 py-3 text-sm outline-none"
                required
              />
            </div>

            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-3.5 text-[#9494B0]" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full bg-[#181827] border border-[#26263E] focus:border-[#7C3AED] rounded-xl pl-10 pr-3 py-3 text-sm outline-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:opacity-95 text-white font-semibold py-3 rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#7C3AED]/30 transition disabled:opacity-50"
            >
              {loading ? 'Please wait...' : mode === 'login' ? t.signIn : t.signUp}
              <ArrowRight size={16} />
            </button>

            <button
              type="button"
              onClick={handleSendOtp}
              className="w-full bg-[#181827] border border-[#7C3AED]/40 text-[#C084FC] py-2.5 rounded-xl text-xs font-medium"
            >
              Login with 6-Digit Gmail OTP
            </button>

            <div className="flex items-center gap-2 my-2">
              <div className="h-px flex-1 bg-[#26263E]" />
              <span className="text-[10px] text-[#9494B0] uppercase">or</span>
              <div className="h-px flex-1 bg-[#26263E]" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={loading}
              className="w-full bg-white text-gray-900 font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2"
            >
              <span>G</span> {t.continueGoogle}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'signup' : 'login');
                  setError('');
                }}
                className="text-xs text-[#A855F7] hover:underline"
              >
                {mode === 'login' ? 'New here? Create Account' : 'Already have an account? Sign In'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
