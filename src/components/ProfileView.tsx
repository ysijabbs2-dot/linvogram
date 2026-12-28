import React, { useRef, useState } from 'react';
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
  Download,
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

const QR_THEMES: [string, string][] = [
  ['#2A2A33', '#000000'], ['#A855F7', '#2E1065'], ['#7C3AED', '#0B0620'], ['#C084FC', '#6D28D9'], ['#818CF8', '#312E81'],
  ['#60A5FA', '#1E3A8A'], ['#22D3EE', '#155E75'], ['#2DD4BF', '#134E4A'], ['#4ADE80', '#14532D'], ['#FACC15', '#854D0E'],
  ['#FB923C', '#9A3412'], ['#F87171', '#7F1D1D'], ['#F472B6', '#831843'], ['#E879F9', '#701A75'], ['#CBD5E1', '#475569']
];

const QR_EMOJIS = ['😎', '🔥', '❤️', '👑', '⚡', '💜', '🚀', '🎉', '💎', '✨', '🦋', '🌟'];

const EMOJI_SPOTS = Array.from({ length: 36 }, (_, i) => ({
  x: ((i % 4) * 25 + 4 + ((i * 37) % 17)) % 94,
  y: (Math.floor(i / 4) * 11 + ((i * 53) % 9)) % 97,
  size: 14 + ((i * 29) % 20),
  dur: 5 + ((i * 7) % 6),
  delay: -((i * 13) % 9)
}));

const CSS = `
@keyframes lvSlide{from{opacity:0;transform:translate3d(28px,0,0)}}
@keyframes lvPop{0%{transform:scale(.9)}55%{transform:scale(1.04)}80%{transform:scale(.99)}100%{transform:scale(1)}}
@keyframes lvSheet{from{transform:translate3d(0,100%,0)}}
@keyframes lvZoom{from{opacity:0;transform:scale(.6)}}
@keyframes lvDrift{0%,100%{transform:translate3d(0,0,0) rotate(-14deg)}50%{transform:translate3d(8px,-18px,0) rotate(16deg)}}
.lv-slide{animation:lvSlide .28s cubic-bezier(.2,.8,.2,1) backwards}
.lv-pop{animation:lvPop .45s cubic-bezier(.3,.7,.4,1)}
.lv-sheet{animation:lvSheet .34s cubic-bezier(.2,.9,.25,1) backwards}
.lv-zoom{animation:lvZoom .32s cubic-bezier(.2,.9,.25,1.1) backwards}
.lv-drift{animation:lvDrift ease-in-out infinite;will-change:transform}
button:active{transform:scale(.95)}
@media (prefers-reduced-motion:reduce){.lv-drift{animation:none}}
`;

const SAFE = 'pt-[calc(env(safe-area-inset-top,0px)+14px)]';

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
  const [photoUploading, setPhotoUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
          const img = new Image();
          img.onerror = reject;
          img.onload = () => {
            const size = 256;
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            if (!ctx) return reject(new Error('No canvas'));
            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
            resolve(canvas.toDataURL('image/jpeg', 0.8));
          };
          img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
      });
      await updateDoc(doc(db, 'users', user.uid), { avatarUrl: dataUrl });
      onUserUpdated({ ...user, avatarUrl: dataUrl });
      notify('Profile photo updated!');
    } catch {
      notify('Could not update photo');
    } finally {
      setPhotoUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  // Editable fields
  const [nameInput, setNameInput] = useState(user.name);
  const [bioInput, setBioInput] = useState(user.bio || '');
  const [usernameInput, setUsernameInput] = useState(user.username || '');
  const [birthdayInput, setBirthdayInput] = useState((user as any).birthday || '');
  const [profileColor, setProfileColor] = useState((user as any).profileColor || '#7C3AED');

  // QR Customizer
  const [qrMode, setQrMode] = useState<'none' | 'emoji' | 'color'>('none');
  const [theme, setTheme] = useState(1);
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
    if (nameError) {
      notify(nameError);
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

  const toastEl = toast && (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#23232B] text-white text-xs px-4 py-2 rounded-full flex items-center gap-1.5 shadow-xl z-[60]">
      <Check size={14} className="text-emerald-400" /> {toast}
    </div>
  );

  const link = `https://linvogram.app/@${user.username}`;
  const photo: string | undefined = (user as any).photoURL;
  const initials = (user.name || 'L').slice(0, 2).toUpperCase();
  const cleanName = usernameInput.toLowerCase();
  const nameError = !/^[a-z0-9_]*$/.test(cleanName)
    ? 'Only a-z, 0-9 and underscores are allowed.'
    : cleanName.length < 5 ? 'Minimum 5 characters required.' : '';

  const shareLink = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Linvogram', url: link });
      else copyLink();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') copyLink();
    }
  };

  const downloadQr = async () => {
    const svg = document.getElementById('lv-qr');
    if (!svg) return;
    const load = (src: string) =>
      new Promise<HTMLImageElement>((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = rej;
        img.src = src;
      });
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const c = canvas.getContext('2d');
      if (!c) return;
      const g = c.createRadialGradient(540, 700, 0, 540, 700, 1400);
      g.addColorStop(0, QR_THEMES[theme][0]);
      g.addColorStop(1, QR_THEMES[theme][1]);
      c.fillStyle = g;
      c.fillRect(0, 0, 1080, 1920);
      c.globalAlpha = 0.4;
      EMOJI_SPOTS.forEach((p) => {
        c.font = `${p.size * 2.8}px sans-serif`;
        c.fillText(qrEmoji, p.x * 10.8, p.y * 19.2 + 70);
      });
      c.globalAlpha = 1;
      c.fillStyle = '#fff';
      c.beginPath();
      // arcTo works on older Android WebViews
      c.moveTo(190, 480);
      c.arcTo(930, 480, 930, 1360, 64);
      c.arcTo(930, 1360, 150, 1360, 64);
      c.arcTo(150, 1360, 150, 480, 64);
      c.arcTo(150, 480, 930, 480, 64);
      c.fill();
      const clone = svg.cloneNode(true) as SVGElement;
      clone.querySelectorAll('image').forEach((n) => n.remove());
      clone.setAttribute('width', '620');
      clone.setAttribute('height', '620');
      const xml = new XMLSerializer().serializeToString(clone);
      c.drawImage(await load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`), 230, 550);
      const logo = await load('/logo.jpg');
      c.drawImage(logo, 475, 795, 130, 130);
      c.fillStyle = '#09090F';
      c.textAlign = 'center';
      c.font = 'bold 56px sans-serif';
      c.fillText(`@${(user.username || 'user').toUpperCase()}`, 540, 1250);
      c.fillStyle = '#6B7280';
      c.font = '34px sans-serif';
      c.fillText(`linvogram.app/@${user.username}`, 540, 1310);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `linvogram-${user.username || 'user'}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      notify('QR image downloaded');
    } catch {
      notify('Download failed');
    }
  };

  // ===================== QR SHARE SCREEN =====================
  if (screen === 'qr') {
    const round = 'w-11 h-11 rounded-full bg-black/40 backdrop-blur flex items-center justify-center text-white';
    return (
      <div
        key="qr"
        className="lv-zoom fixed inset-0 z-50 flex flex-col items-center justify-between p-4 overflow-hidden"
        style={{ background: `radial-gradient(circle at 50% 38%, ${QR_THEMES[theme][0]}, ${QR_THEMES[theme][1]} 85%)` }}
      >
        <style>{CSS}</style>
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden opacity-40">
          {EMOJI_SPOTS.map((p, i) => (
            <span
              key={i}
              className="lv-drift absolute"
              style={{ left: `${p.x}%`, top: `${p.y}%`, fontSize: p.size, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s` }}
            >
              {qrEmoji}
            </span>
          ))}
        </div>

        <div className={`w-full flex justify-between relative z-10 ${SAFE}`}>
          <button onClick={() => { setQrMode('none'); setScreen('main'); }} className={round} aria-label="Close">
            <X size={20} />
          </button>
          <button onClick={copyLink} className={round} aria-label="Copy link">
            <Copy size={18} />
          </button>
        </div>

        <div key={`${theme}${qrEmoji}`} className="lv-pop relative z-10 bg-white rounded-[28px] p-6 shadow-2xl flex flex-col items-center">
          <QRCodeSVG
            id="lv-qr"
            value={link}
            size={qrMode === 'none' ? 220 : 170}
            level="H"
            fgColor="#09090F"
            imageSettings={{ src: '/logo.jpg', width: qrMode === 'none' ? 46 : 36, height: qrMode === 'none' ? 46 : 36, excavate: true }}
          />
          <div className="mt-4 text-black font-extrabold text-lg">@{(user.username || 'user').toUpperCase()}</div>
          <div className="text-gray-500 text-xs">linvogram.app/@{user.username}</div>
        </div>

        <div className="w-full max-w-sm relative z-10 space-y-3 pb-[env(safe-area-inset-bottom,0px)]">
          {qrMode !== 'none' && (
            <div key={qrMode} className="lv-sheet bg-[#18181D]/95 backdrop-blur rounded-3xl p-3 border border-white/10">
              <div className={`grid gap-2.5 justify-items-center ${qrMode === 'emoji' ? 'grid-cols-6' : 'grid-cols-5'}`}>
                {qrMode === 'emoji'
                  ? QR_EMOJIS.map((em) => (
                      <button key={em} onClick={() => setQrEmoji(em)} className={`text-2xl w-11 h-11 rounded-full ${qrEmoji === em ? 'bg-[#7C3AED]/50' : ''}`}>
                        {em}
                      </button>
                    ))
                  : QR_THEMES.map(([a, b], i) => (
                      <button
                        key={a}
                        aria-label={`Theme ${i + 1}`}
                        onClick={() => setTheme(i)}
                        className={`w-11 h-11 rounded-full border-2 ${theme === i ? 'border-white' : 'border-transparent'}`}
                        style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}
                      />
                    ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <button onClick={shareLink} className={round} aria-label="Share">
              <Share2 size={20} />
            </button>
            <div className="bg-black/45 backdrop-blur-lg rounded-full px-3 py-1.5 flex gap-4 border border-white/10">
              <button onClick={() => setQrMode(qrMode === 'color' ? 'none' : 'color')} className={`p-2 rounded-full text-white ${qrMode === 'color' ? 'bg-white/20' : ''}`} aria-label="Colors">
                <Palette size={20} />
              </button>
              <button onClick={() => setQrMode(qrMode === 'emoji' ? 'none' : 'emoji')} className={`p-2 rounded-full text-white ${qrMode === 'emoji' ? 'bg-white/20' : ''}`} aria-label="Emoji">
                <Smile size={20} />
              </button>
            </div>
            <button onClick={downloadQr} className={round} aria-label="Download PNG">
              <Download size={20} />
            </button>
          </div>
        </div>
        {toastEl}
      </div>
    );
  }

  // ===================== FULL PHOTO VIEWER =====================
  if (screen === 'photo') {
    return (
      <div key="photo" className="fixed inset-0 z-50 bg-black flex flex-col overflow-y-auto">
        <style>{CSS}</style>
        <div
          className="lv-zoom origin-top relative w-full aspect-square shrink-0 flex items-center justify-center text-8xl font-bold text-white bg-cover bg-center"
          style={{ backgroundColor: profileColor, backgroundImage: photo ? `url(${photo})` : undefined }}
        >
          {!photo && initials}
          <button onClick={() => setScreen('main')} className={`absolute left-3 top-0 ${SAFE}`} aria-label="Back">
            <span className="block p-2 rounded-full bg-black/40"><ArrowLeft size={21} /></span>
          </button>
          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
            <div className="text-xl font-bold">{user.name}</div>
            <div className="text-xs text-white/70">online</div>
          </div>
        </div>
        <div className="lv-slide grid grid-cols-2 gap-2.5 p-3">
          <button onClick={() => setScreen('account')} className="bg-[#141418] rounded-2xl py-3 flex flex-col items-center gap-1 text-xs">
            <Edit3 size={19} /> Edit Info
          </button>
          <button onClick={onOpenSettingsTab} className="bg-[#141418] rounded-2xl py-3 flex flex-col items-center gap-1 text-xs">
            <Settings size={19} /> Settings
          </button>
        </div>
      </div>
    );
  }

  // ===================== SET USERNAME SCREEN =====================
  if (screen === 'username') {
    return (
      <div key="username" className="lv-slide fixed inset-0 z-50 bg-black flex flex-col">
        <style>{CSS}</style>
        <div className={`px-4 ${SAFE} pb-3 flex items-center justify-between border-b border-white/5`}>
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
          <p className={`text-xs px-1 ${nameError ? 'text-red-400' : 'text-emerald-400'}`}>
            {nameError || `linvogram.app/@${cleanName} looks good.`}
          </p>
        </div>
        {toastEl}
      </div>
    );
  }

  // ===================== ACCOUNT / EDIT INFO SCREEN =====================
  if (screen === 'account') {
    return (
      <div key="account" className="lv-slide fixed inset-0 z-50 bg-black flex flex-col overflow-y-auto pb-10">
        <style>{CSS}</style>
        <div className={`px-4 ${SAFE} pb-3 flex items-center justify-between border-b border-white/5 shrink-0`}>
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
        {toastEl}
      </div>
    );
  }

  // ===================== MAIN PROFILE TAB =====================
  return (
    <div key="main" className="lv-slide flex-1 overflow-y-auto pb-28 bg-black relative">
      <style>{CSS}</style>
      {/* Top Bar */}
      <div className="px-4 pt-[calc(env(safe-area-inset-top,0px)+14px)] pb-2 flex items-center justify-between relative">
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
          <div className="lv-zoom origin-top-right absolute right-4 top-16 w-52 bg-[#18181D] border border-white/10 rounded-2xl py-1.5 shadow-2xl z-40 text-sm">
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
              <Copy size={16} className="text-emerald-400" /> Copy link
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
          <div className="w-full h-full rounded-full bg-[#141418] overflow-hidden flex items-center justify-center text-3xl font-bold text-white">
            {photo ? (
              <img src={photo} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              (user.name || 'L').slice(0, 2).toUpperCase()
            )}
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
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handlePhotoSelected}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={photoUploading}
          className="bg-[#141418] rounded-2xl py-3 flex flex-col items-center gap-1 text-xs font-medium hover:bg-white/5 disabled:opacity-50"
        >
          <Camera size={19} /> {photoUploading ? 'Saving...' : 'Set Photo'}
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
        <div className="relative grid grid-cols-2 w-64 bg-[#141418] rounded-full p-1">
          <span
            className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#7C3AED]/30 transition-transform duration-300"
            style={{ transform: `translateX(${subTab === 'posts' ? 0 : 100}%)` }}
          />
          {(['posts', 'archived'] as const).map((id) => (
            <button
              key={id}
              onClick={() => setSubTab(id)}
              className={`relative py-1.5 text-xs font-semibold flex items-center justify-center gap-1 ${subTab === id ? 'text-[#C084FC]' : 'text-[#8E8E98]'}`}
            >
              {id === 'archived' && <Archive size={12} />}
              {id === 'posts' ? 'Posts' : 'Archived Posts'}
            </button>
          ))}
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

      {toastEl}
    </div>
  );
};