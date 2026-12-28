import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import {
  X,
  Copy,
  ShieldCheck,
  EyeOff,
  MessageSquare,
  Globe,
  LogOut,
  Save
} from 'lucide-react';
import { db } from '../firebase';
import { Lang } from '../i18n';
import { UserProfile } from '../types';
import { Avatar, DisplayName } from './Badges';

interface Props {
  user: UserProfile;
  lang: Lang;
  t: Record<string, string>;
  onLangChange: (l: Lang) => void;
  onUserUpdated: (u: UserProfile) => void;
  onLogout: () => void;
  onClose: () => void;
}

export const SettingsView: React.FC<Props> = ({
  user,
  lang,
  t,
  onLangChange,
  onUserUpdated,
  onLogout,
  onClose
}) => {
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio);
  const [hideLastSeen, setHideLastSeen] = useState(user.hideLastSeen);
  const [twoFa, setTwoFa] = useState(!!user.twoFactorEnabled);
  const [twoFaPin, setTwoFaPin] = useState(user.twoFactorPin || '');
  const [greetingEnabled, setGreetingEnabled] = useState(!!user.greetingEnabled);
  const [greetingText, setGreetingText] = useState(
    user.greetingText || 'Thanks for messaging! I will reply soon.'
  );
  const [awayEnabled, setAwayEnabled] = useState(!!user.awayEnabled);
  const [awayText, setAwayText] = useState(user.awayText || 'I am currently away.');
  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = async () => {
    const updates = {
      name: name.trim() || user.name,
      bio: bio.trim(),
      hideLastSeen,
      twoFactorEnabled: twoFa,
      twoFactorPin: twoFa ? twoFaPin : '',
      greetingEnabled,
      greetingText,
      awayEnabled,
      awayText
    };
    await updateDoc(doc(db, 'users', user.uid), updates);
    onUserUpdated({ ...user, ...updates });
    setSavedMsg('Settings saved!');
    setTimeout(() => setSavedMsg(''), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#12121D] border border-[#26263E] rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base">{t.settings}</h2>
          <button onClick={onClose} className="p-2 rounded-full bg-[#181827]">
            <X size={18} />
          </button>
        </div>

        <div className="flex items-center gap-3 bg-[#181827] border border-[#26263E] rounded-2xl p-3">
          <Avatar name={user.name} isPremium={user.isPremium} online size="lg" />
          <div className="min-w-0 flex-1">
            <DisplayName name={user.name} isPremium={user.isPremium} isVerified={user.isVerified} />
            <div className="text-xs text-[#9494B0]">@{user.username}</div>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(`https://linvogram.app/@${user.username}`);
                setSavedMsg('Link copied!');
              }}
              className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#A855F7]"
            >
              <Copy size={11} /> linvogram.app/@{user.username}
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Display Name"
            className="w-full bg-[#181827] border border-[#26263E] rounded-xl px-3 py-2 text-sm outline-none"
          />
          <input
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Bio"
            className="w-full bg-[#181827] border border-[#26263E] rounded-xl px-3 py-2 text-sm outline-none"
          />
        </div>

        {/* Language */}
        <div className="bg-[#181827] border border-[#26263E] rounded-2xl p-3 space-y-2">
          <div className="text-xs font-semibold flex items-center gap-1.5 text-[#C084FC]">
            <Globe size={14} /> App Language
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {([
              ['en', 'EN'],
              ['hi', 'हिंदी'],
              ['hinglish', 'Hing'],
              ['es', 'ES']
            ] as [Lang, string][]).map(([code, label]) => (
              <button
                key={code}
                onClick={() => onLangChange(code)}
                className={`py-1.5 rounded-lg text-xs font-medium ${
                  lang === code ? 'bg-[#7C3AED] text-white' : 'bg-[#12121D] text-[#9494B0]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Privacy & 2FA */}
        <div className="bg-[#181827] border border-[#26263E] rounded-2xl p-3 space-y-3 text-xs">
          <label className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <EyeOff size={15} className="text-[#A855F7]" /> Hide My Last Seen
            </span>
            <input
              type="checkbox"
              checked={hideLastSeen}
              onChange={(e) => setHideLastSeen(e.target.checked)}
              className="accent-[#7C3AED] w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <ShieldCheck size={15} className="text-[#A855F7]" /> Two-Step Verification (2FA)
            </span>
            <input
              type="checkbox"
              checked={twoFa}
              onChange={(e) => setTwoFa(e.target.checked)}
              className="accent-[#7C3AED] w-4 h-4"
            />
          </label>
          {twoFa && (
            <input
              type="password"
              value={twoFaPin}
              onChange={(e) => setTwoFaPin(e.target.value)}
              placeholder="Set 2FA PIN"
              className="w-full bg-[#12121D] border border-[#26263E] rounded-xl px-3 py-2 outline-none"
            />
          )}
        </div>

        {/* Business Auto-Messages */}
        <div className="bg-[#181827] border border-[#26263E] rounded-2xl p-3 space-y-2 text-xs">
          <div className="font-semibold flex items-center gap-1.5 text-[#C084FC]">
            <MessageSquare size={14} /> {t.businessAuto}
          </div>
          <label className="flex items-center justify-between">
            <span>Greeting Message (first chat)</span>
            <input
              type="checkbox"
              checked={greetingEnabled}
              onChange={(e) => setGreetingEnabled(e.target.checked)}
              className="accent-[#7C3AED] w-4 h-4"
            />
          </label>
          {greetingEnabled && (
            <input
              value={greetingText}
              onChange={(e) => setGreetingText(e.target.value)}
              className="w-full bg-[#12121D] border border-[#26263E] rounded-xl px-3 py-1.5 outline-none"
            />
          )}
          <label className="flex items-center justify-between pt-1">
            <span>Away Message (when offline)</span>
            <input
              type="checkbox"
              checked={awayEnabled}
              onChange={(e) => setAwayEnabled(e.target.checked)}
              className="accent-[#7C3AED] w-4 h-4"
            />
          </label>
          {awayEnabled && (
            <input
              value={awayText}
              onChange={(e) => setAwayText(e.target.value)}
              className="w-full bg-[#12121D] border border-[#26263E] rounded-xl px-3 py-1.5 outline-none"
            />
          )}
        </div>

        {savedMsg && <div className="text-center text-xs text-emerald-400">{savedMsg}</div>}

        <button
          onClick={handleSave}
          className="w-full bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-1.5"
        >
          <Save size={15} /> Save Settings
        </button>

        <button
          onClick={onLogout}
          className="w-full bg-red-500/15 border border-red-500/30 text-red-300 py-2.5 rounded-xl text-sm flex items-center justify-center gap-1.5"
        >
          <LogOut size={15} /> {t.logout}
        </button>
      </div>
    </div>
  );
};
