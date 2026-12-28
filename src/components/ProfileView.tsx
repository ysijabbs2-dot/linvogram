import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Camera,
  Edit3,
  Settings,
  QrCode,
  MoreVertical,
  Copy,
  Check,
  Archive,
  X,
  Mail,
  AtSign,
  Cake,
  Megaphone,
  Bot,
  LogOut,
  Palette,
  Smile,
  Share2,
  ChevronRight
} from 'lucide-react';
import { db } from '../firebase';
import { UserProfile } from '../types';
import { DisplayName } from './Badges';

interface Props {
  user: UserProfile;
  onUserUpdated: (u: UserProfile) => void;
  onOpenSettingsTab: () => void;
  onOpenBusiness: () => void;
  onOpenPremium: () => void;
  onLogout: () => void;
}

const QR_BG_COLORS = [
  '#0E0E12', '#1F2937', '#3B0764', '#581C87', '#7C3AED',
  '#1D4ED8', '#0284C7', '#0F766E', '#15803D', '#CA8A04',
  '#EA580C', '#DC2626', '#BE185D', '#4B5563', '#64748B'
];

const QR_EMOJIS = ['😎', '🔥', '❤️', '👑', '⚡', '💜', '🚀', '🎉', '💎', '✨', '🦋', '🌟'];

export const ProfileView: React.FC<Props> = ({
  user,
  onUserUpdated,
  onOpenSettingsTab,
  onOpenBusiness,
  onOpenPremium,
  onLogout
}) => {
  const [screen, setScreen] = useState<'main' | 'account' | 'username' | 'qr' | 'photo'>('main');
  const [subTab, setSubTab] = useState<'posts' | 'archived'>('posts');
  const [showMenu, setShowMenu] = useState(false);
  const [toast, setToast] = useState('');

  // Editable fields
  const [nameInput, setNameInput] = useState(user.name);
  const [bioInput, setBioInput] = useState(user.bio || '');
  const [usernameInput, setUsernameInput] = useState(user.username || '');
  const [birthdayInput, setBirthdayInput] = useState((user as any).birthday || '');
  const [profileColor, setProfileColor] = useState((user as any).profileColor || '#7C3AED');

  // QR Customizer
  const [qrMode, setQrMode] = useState<'none' | 'emoji' | 'color'>('none');
  const [qrBg, setQrBg] = useState('#141418');
  const [qrEmoji, setQrEmoji] = useState('😎');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 1800);
  };

  const copyLink = () => {
    navigator.clipboard?.writeText(`https://linvogram.app/@${user.username}`);
    notify('Link copied to clipboard');
    setShowMenu(false);
  };

  const saveAccount = async () => {
    const updates: any = {
      name: nameInput.trim() || user.name,
      bio: bioInput.slice(0, 70),
      birthday: birthdayInput
    };
    await updateDoc(doc(db, 'users', user.uid), updates);
    onUserUpdated({ ...user, ...updates });
    notify('Account saved');
    setScreen('main');
  };

  const saveUsername = async () => {
    const clean = usernameInput.toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (clean.length < 5) {
      notify('Minimum 5 characters required');
      return;
    }
    await updateDoc(doc(db, 'users', user.uid), { username: clean });
    onUserUpdated({ ...user, username: clean });
    notify('Username updated');
    setScreen('account');
  };

  const cycleProfileColor = async () => {
    const palette = ['#7C3AED', '#2563EB', '#059669', '#DB2777', '#EA580C'];
    const idx = palette.indexOf(profileColor);
    const next = palette[(idx + 1) % palette.length];
    setProfileColor(next);
    await updateDoc(doc(db, 'users', user.uid), { profileColor: next } as any);
    setShowMenu(false);
    notify('Profile color updated');
  };

  // ===================== QR SHARE SCREEN =====================
  if (screen === 'qr') {
    return (
      <div
        className="fixed inset-0 z-50 flex flex-col items-center justify-between p-5 transition-colors duration-300 overflow-hidden"
        style={{ backgroundColor: qrBg }}
      >
        {/* Emoji Background Pattern */}
        <div className="absolute inset-0 opacity-25 pointer-events-none grid grid-cols-6 gap-6 p-4 text-3xl select-none overflow-hidden">
          {Array.from({ length: 42 }).map((_, i) => (
            <span key={i} className="flex items-center justify-center">
              {qrEmoji}
            </span>
          ))}
        </div>

        {/* Top Bar */}
        <div className="w-full flex items-center justify-between relative z-10 pt-3">
          <button
            onClick={() => setScreen('main')}
            className="w-10 h-10 rounded-full bg-black/40 backdrop-blur flex items-center justify-center text-white"
          >
            <X size={20} />
          </button>
          <button
            onClick={copyLink}
            className="px-4 py-2 rounded-full bg-black/40 backdrop-blur text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <QrCode size={14} /> Copy Link
          </button>
        </div>

        {/* Center White QR Card */}
        <div className="relative z-10 bg-white rounded-3xl p-6 shadow-2xl flex flex-col items-center">
          <QRCodeSVG
            value={`https://linvogram.app/@${user.username}`}
            size={210}
            fgColor="#09090F"
          />
          <div className="mt-4 text-black font-bold tracking-wide text-lg">
            @{(user.username || 'user').toUpperCase()}
          </div>
        </div>

        {/* Bottom Customizer */}
        <div className="w-full max-w-sm relative z-10 space-y-3 pb-2">
          {qrMode === 'emoji' && (
            <div className="bg-[#18181D]/95 backdrop-blur rounded-2xl p-3 grid grid-cols-6 gap-2 border border-white/10">
              {QR_EMOJIS.map((em) => (
                <button
                  key={em}
                  onClick={() => setQrEmoji(em)}
                  className={`text-2xl py-1.5 rounded-xl ${
                    qrEmoji === em ? 'bg-[#7C3AED]/40' : ''
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          {qrMode === 'color' && (
            <div className="bg-[#18181D]/95 backdrop-blur rounded-2xl p-3 grid grid-cols-5 gap-3 border border-white/10 justify-items-center">
              {QR_BG_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setQrBg(c)}
                  className={`w-10 h-10 rounded-full border-2 ${
                    qrBg === c ? 'border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          )}

          <div className="bg-black/45 backdrop-blur-lg rounded-full px-5 py-2.5 flex items-center justify-around border border-white/10">
            <button
              onClick={() => setQrMode(qrMode === 'color' ? 'none' : 'color')}
              className={`p-2 rounded-full ${qrMode === 'color' ? 'bg-white/20' : ''}`}
            >
              <Palette size={20} className="text-white" />
            </button>
            <button
              onClick={() => setQrMode(qrMode === 'emoji' ? 'none' : 'emoji')}
              className={`p-2 rounded-full ${qrMode === 'emoji' ? 'bg-white/20' : ''}`}
            >
              <Smile size={20} className="text-white" />
            </button>
            <button onClick={copyLink} className="p-2 rounded-full">
              <Share2 size={20} className="text-white" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===================== FULL PHOTO VIEWER =====================
  if (screen === 'photo') {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col">
        <div className="px-4 pt-6 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setScreen('main')} className="p-2 rounded-full hover:bg-white/10">
              <ArrowLeft size={21} />
            </button>
            <div>
              <div className="font-semibold text-base">{user.name}</div>
              <div className="text-xs text-[#8E8E98]">Profile Photo</div>
            </div>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center p-6">
          <div
            className="w-72 h-72 rounded-3xl flex items-center justify-center text-7xl font-bold text-white shadow-2xl"
            style={{ backgroundColor: profileColor }}
          >
            {(user.name || 'L').slice(0, 2).toUpperCase()}
          </div>
        </div>
      </div>
    );
  }

  // ===================== SET USERNAME SCREEN =====================
  if (screen === 'username') {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col">
        <div className="px-4 pt-6 pb-3 flex items-center justify-between border-b border-white/5">
          <div className="flex items-center gap-3">
            <button onClick={() => setScreen('account')} className="p-2 rounded-full hover:bg-white/10">
              <ArrowLeft size={21} />
            </button>
            <h2 className="text-lg font-bold">Username</h2>
          </div>
          <button
            onClick={saveUsername}
            className="bg-white text-black text-xs font-bold px-4 py-1.5 rounded-full"
          >
            Save
          </button>
        </div>
        <div className="p-4 space-y-3">
          <div className="bg-[#141418] rounded-2xl p-4">
            <div className="text-xs text-[#A855F7] font-semibold mb-1.5">Set username</div>
            <div className="flex items-center text-[15px]">
              <span className="text-[#8E8E98]">linvogram.app/@</span>
              <input
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                className="flex-1 bg-transparent outline-none text-white"
                placeholder="username"
              />
            </div>
          </div>
          <p className="text-xs text-[#8E8E98] px-1 leading-relaxed">
            You can choose a username on Linvogram. People will be able to find you by this username
            and contact you without needing your email.
            <br />
            Use a-z, 0-9 and underscores. Minimum length is 5 characters.
          </p>
        </div>
        {toast && (
          <div className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-[#23232B] text-white text-xs px-4 py-2 rounded-full">
            {toast}
          </div>
        )}
      </div>
    );
  }

  // ===================== ACCOUNT / EDIT INFO SCREEN =====================
  if (screen === 'account') {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col overflow-y-auto pb-10">
        <div className="px-4 pt-6 pb-3 flex items-center justify-between border-b border-white/5 shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={() => setScreen('main')} className="p-2 rounded-full hover:bg-white/10">
              <ArrowLeft size={21} />
            </button>
            <h2 className="text-lg font-bold">Account</h2>
          </div>
          <button
            onClick={saveAccount}
            className="bg-[#7C3AED] text-white text-xs font-bold px-4 py-1.5 rounded-full"
          >
            Save
          </button>
        </div>

        <div className="p-3.5 space-y-3">
          {/* Name Card */}
          <div className="bg-[#141418] rounded-2xl p-4 space-y-2">
            <div className="text-xs text-[#A855F7] font-semibold">Your name</div>
            <input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Display Name"
              className="w-full bg-transparent text-[15px] text-white outline-none border-b border-white/10 pb-2"
            />
          </div>

          {/* Bio Card */}
          <div className="bg-[#141418] rounded-2xl p-4">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs text-[#A855F7] font-semibold">Bio</span>
              <span className="text-xs text-[#8E8E98]">{70 - bioInput.length}</span>
            </div>
            <textarea
              rows={2}
              maxLength={70}
              value={bioInput}
              onChange={(e) => setBioInput(e.target.value)}
              placeholder="Add a few words about yourself"
              className="w-full bg-transparent text-[14.5px] text-white outline-none resize-none"
            />
          </div>
          <p className="text-[11px] text-[#8E8E98] px-2 -mt-1">Everyone can see your bio.</p>

          {/* Your Info Card */}
          <div className="bg-[#141418] rounded-2xl overflow-hidden divide-y divide-white/5">
            <div className="px-4 pt-3 pb-1 text-xs font-semibold text-[#A855F7]">Your Info</div>
            <div className="px-4 py-3 flex items-center gap-3.5">
              <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Mail size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[14.5px] truncate">{user.email}</div>
                <div className="text-[11.5px] text-[#8E8E98]">Gmail account</div>
              </div>
            </div>
            <button
              onClick={() => setScreen('username')}
              className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-white/5"
            >
              <div className="w-8 h-8 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center">
                <AtSign size={16} />
              </div>
              <div className="flex-1">
                <div className="text-[14.5px]">@{user.username}</div>
                <div className="text-[11.5px] text-[#8E8E98]">Username</div>
              </div>
              <ChevronRight size={16} className="text-[#8E8E98]" />
            </button>
            <div className="px-4 py-3 flex items-center gap-3.5">
              <div className="w-8 h-8 rounded-full bg-pink-500/20 text-pink-400 flex items-center justify-center">
                <Cake size={16} />
              </div>
              <div className="flex-1">
                <input
                  value={birthdayInput}
                  onChange={(e) => setBirthdayInput(e.target.value)}
                  placeholder="Add birthday (e.g. Jan 17, 2000)"
                  className="w-full bg-transparent text-[14px] outline-none text-white"
                />
                <div className="text-[11.5px] text-[#8E8E98]">Birthday</div>
              </div>
            </div>
          </div>

          {/* Personal Channel & Chat Automation */}
          <div className="bg-[#141418] rounded-2xl overflow-hidden divide-y divide-white/5">
            <button
              onClick={onOpenPremium}
              className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-white/5"
            >
              <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <Megaphone size={16} />
              </div>
              <span className="flex-1 text-[14.5px] font-medium">Personal channel</span>
              <span className="text-xs font-semibold text-[#A855F7]">Add</span>
            </button>
            <button
              onClick={onOpenBusiness}
              className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-white/5"
            >
              <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Bot size={16} />
              </div>
              <span className="flex-1 text-[14.5px] font-medium flex items-center gap-2">
                Chat Automation
                <span className="text-[9px] font-bold bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded">
                  NEW
                </span>
              </span>
              <ChevronRight size={16} className="text-[#8E8E98]" />
            </button>
          </div>

          <button
            onClick={onLogout}
            className="w-full bg-[#141418] rounded-2xl px-4 py-3.5 flex items-center gap-3 text-red-400 font-medium text-[14.5px]"
          >
            <LogOut size={18} /> Log Out
          </button>
        </div>
      </div>
    );
  }

  // ===================== MAIN PROFILE TAB =====================
  return (
    <div className="flex-1 overflow-y-auto pb-28 bg-black relative">
      {/* Top Bar */}
      <div className="px-4 pt-6 pb-2 flex items-center justify-between relative">
        <button
          onClick={() => setScreen('qr')}
          className="p-2.5 rounded-full bg-[#1A1A1F] text-white"
        >
          <QrCode size={18} />
        </button>
        <button
          onClick={() => setShowMenu((v) => !v)}
          className="p-2.5 rounded-full bg-[#1A1A1F] text-white"
        >
          <MoreVertical size={18} />
        </button>

        {showMenu && (
          <div className="absolute right-4 top-16 w-52 bg-[#18181D] border border-white/10 rounded-2xl py-1.5 shadow-2xl z-40 text-sm">
            <button
              onClick={cycleProfileColor}
              className="w-full px-4 py-2.5 text-left hover:bg-white/5 flex items-center gap-2.5"
            >
              <Palette size={16} className="text-[#A855F7]" /> Change profile color
            </button>
            <button
              onClick={() => {
                setShowMenu(false);
                setScreen('username');
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-white/5 flex items-center gap-2.5"
            >
              <AtSign size={16} className="text-[#38BDF8]" /> Change username
            </button>
            <button
              onClick={copyLink}
              className="w-full px-4 py-2.5 text-left hover:bg-white/5 flex items-center gap-2.5"
            >
              <Copy size={16} className="text-emerald-400" /> Copy link to profile
            </button>
          </div>
        )}
      </div>

      {/* Avatar & Name */}
      <div className="flex flex-col items-center text-center px-4">
        <button
          onClick={() => setScreen('photo')}
          className="w-24 h-24 rounded-full p-[3px] shadow-xl transition-transform active:scale-95"
          style={{
            background: `linear-gradient(135deg, ${profileColor}, #A855F7)`
          }}
        >
          <div className="w-full h-full rounded-full bg-[#141418] flex items-center justify-center text-3xl font-bold text-white">
            {(user.name || 'L').slice(0, 2).toUpperCase()}
          </div>
        </button>
        <div className="mt-3">
          <DisplayName
            name={user.name}
            isPremium={user.isPremium}
            isVerified={user.isVerified}
            className="text-xl"
          />
        </div>
        <span className="text-xs text-[#A855F7] mt-0.5">online</span>
      </div>

      {/* 3 Action Buttons */}
      <div className="grid grid-cols-3 gap-2.5 px-3 mt-4">
        <button
          onClick={() => setScreen('photo')}
          className="bg-[#141418] rounded-2xl py-3 flex flex-col items-center gap-1 text-xs font-medium hover:bg-white/5"
        >
          <Camera size={19} /> Set Photo
        </button>
        <button
          onClick={() => setScreen('account')}
          className="bg-[#141418] rounded-2xl py-3 flex flex-col items-center gap-1 text-xs font-medium hover:bg-white/5"
        >
          <Edit3 size={19} /> Edit Info
        </button>
        <button
          onClick={onOpenSettingsTab}
          className="bg-[#141418] rounded-2xl py-3 flex flex-col items-center gap-1 text-xs font-medium hover:bg-white/5"
        >
          <Settings size={19} /> Settings
        </button>
      </div>

      {/* Info Card */}
      <div className="px-3 mt-4">
        <div className="bg-[#141418] rounded-2xl divide-y divide-white/5 overflow-hidden px-4">
          <div className="py-3">
            <div className="text-[14.5px] font-medium">{user.email}</div>
            <div className="text-[11.5px] text-[#8E8E98]">Email</div>
          </div>
          <div className="py-3">
            <div className="text-[14.5px]">{user.bio || 'No bio set'}</div>
            <div className="text-[11.5px] text-[#8E8E98]">Bio</div>
          </div>
          <div onClick={copyLink} className="py-3 flex items-center justify-between cursor-pointer">
            <div>
              <div className="text-[14.5px] text-[#C084FC]">@{user.username}</div>
              <div className="text-[11.5px] text-[#8E8E98]">Username</div>
            </div>
            <Copy size={15} className="text-[#8E8E98]" />
          </div>
          {birthdayInput && (
            <div className="py-3">
              <div className="text-[14.5px]">{birthdayInput}</div>
              <div className="text-[11.5px] text-[#8E8E98]">Birthday</div>
            </div>
          )}
        </div>
      </div>

      {/* Posts / Archived Posts Toggle */}
      <div className="flex justify-center mt-5">
        <div className="inline-flex bg-[#141418] rounded-full p-1">
          <button
            onClick={() => setSubTab('posts')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold ${
              subTab === 'posts' ? 'bg-[#7C3AED]/30 text-[#C084FC]' : 'text-[#8E8E98]'
            }`}
          >
            Posts
          </button>
          <button
            onClick={() => setSubTab('archived')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 ${
              subTab === 'archived' ? 'bg-[#7C3AED]/30 text-[#C084FC]' : 'text-[#8E8E98]'
            }`}
          >
            <Archive size={12} /> Archived Posts
          </button>
        </div>
      </div>

      <div className="text-center px-8 mt-10">
        <p className="text-[16px] font-bold">
          {subTab === 'posts' ? 'No posts yet...' : 'No stories yet...'}
        </p>
        <p className="text-[12.5px] text-[#8E8E98] mt-1">
          {subTab === 'posts'
            ? 'Publish photos and videos to display on your profile page'
            : 'Upload a new story to view it here.'}
        </p>
        <button
          onClick={onOpenPremium}
          className="mt-5 inline-flex items-center gap-2 bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white font-semibold text-sm px-6 py-2.5 rounded-full shadow-lg"
        >
          <Camera size={16} /> Add a post
        </button>
      </div>

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-[#23232B] text-white text-xs px-4 py-2 rounded-full flex items-center gap-1.5 shadow-xl z-50">
          <Check size={14} className="text-emerald-400" /> {toast}
        </div>
      )}
    </div>
  );
};