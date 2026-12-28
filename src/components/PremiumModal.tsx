import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, orderBy, addDoc } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  X,
  Check,
  CheckCircle2,
  Clock,
  ChevronRight,
  ChevronLeft,
  Star,
  Sparkles,
  Cloud,
  Copy,
  Layers,
  Store,
  Eye,
  Mic,
  Gauge,
  Languages,
  Smile,
  Crown,
  Palette,
  BadgeCheck,
  ShieldOff,
  Smartphone,
  Ban,
  MapPin,
  MessageSquare,
  Send,
  Link2,
  Bot,
  FileText
} from 'lucide-react';
import { db, BACKEND_URL } from '../firebase';
import { PaymentRecord, SubscriptionPlan, UserProfile } from '../types';

interface Props {
  user: UserProfile;
  onClose: () => void;
}

const DEFAULT_PLANS: SubscriptionPlan[] = [
  { id: 'yearly', name: 'Annual', durationDays: 365, priceInr: 799, badgeText: '-37%', active: true },
  { id: '6months', name: '6 Months', durationDays: 180, priceInr: 449, badgeText: '-25%', active: true },
  { id: '3months', name: '3 Months', durationDays: 90, priceInr: 249, badgeText: 'Popular', active: true },
  { id: 'monthly', name: 'Monthly', durationDays: 30, priceInr: 99, badgeText: '', active: true }
];

interface PerkItem {
  id: string;
  title: string;
  desc: string;
  icon: any;
  bg: string;
  gradFrom: string;
  gradTo: string;
  type?: 'standard' | 'limits' | 'business' | 'stories';
}

const PERKS: PerkItem[] = [
  {
    id: 'stories',
    title: 'Stories',
    desc: 'Unlimited posting, priority order, stealth mode, permanent view history and more.',
    icon: Sparkles,
    bg: 'bg-sky-500',
    gradFrom: '#0EA5E9',
    gradTo: '#6366F1',
    type: 'stories'
  },
  {
    id: 'storage',
    title: 'Unlimited Cloud Storage',
    desc: 'Store chats, photos, and documents in the cloud with priority speed.',
    icon: Cloud,
    bg: 'bg-blue-500',
    gradFrom: '#3B82F6',
    gradTo: '#7C3AED'
  },
  {
    id: 'limits',
    title: 'Doubled Limits',
    desc: 'Up to 1000 channels, 30 folders, 10 pins, 20 public links and more.',
    icon: Layers,
    bg: 'bg-violet-500',
    gradFrom: '#7C3AED',
    gradTo: '#EC4899',
    type: 'limits'
  },
  {
    id: 'business',
    title: 'Linvogram Business',
    desc: 'Upgrade your account with greeting messages, away replies, quick replies & links.',
    icon: Store,
    bg: 'bg-purple-500',
    gradFrom: '#9333EA',
    gradTo: '#EC4899',
    type: 'business'
  },
  {
    id: 'lastseen',
    title: 'Last Seen Times',
    desc: 'View the last seen and online times of others even if you hide yours.',
    icon: Eye,
    bg: 'bg-fuchsia-500',
    gradFrom: '#C026D3',
    gradTo: '#7C3AED'
  },
  {
    id: 'voicetotext',
    title: 'Voice-to-Text Conversion',
    desc: 'Ability to read transcripts of incoming voice messages instantly.',
    icon: Mic,
    bg: 'bg-pink-500',
    gradFrom: '#EC4899',
    gradTo: '#F43F5E'
  },
  {
    id: 'speed',
    title: 'Faster Download Speed',
    desc: 'Priority speed when opening photos, files, and media in chats.',
    icon: Gauge,
    bg: 'bg-rose-500',
    gradFrom: '#F43F5E',
    gradTo: '#F97316'
  },
  {
    id: 'translate',
    title: 'Real-Time Translation',
    desc: 'Switch between English, Hindi, Hinglish, and Spanish across the app.',
    icon: Languages,
    bg: 'bg-amber-500',
    gradFrom: '#F59E0B',
    gradTo: '#EC4899'
  },
  {
    id: 'emoji',
    title: 'Animated Emoji',
    desc: 'Send bouncing, glowing animated emojis in any chat, group, or channel.',
    icon: Smile,
    bg: 'bg-orange-500',
    gradFrom: '#F97316',
    gradTo: '#7C3AED'
  },
  {
    id: 'colors',
    title: 'Name and Profile Colors',
    desc: 'Stand out with a glowing gradient name and custom avatar ring.',
    icon: Palette,
    bg: 'bg-indigo-500',
    gradFrom: '#6366F1',
    gradTo: '#A855F7'
  },
  {
    id: 'badge',
    title: 'Profile Badge',
    desc: 'An exclusive crown badge next to your name showing Premium status.',
    icon: BadgeCheck,
    bg: 'bg-cyan-500',
    gradFrom: '#06B6D4',
    gradTo: '#7C3AED'
  },
  {
    id: 'noshare',
    title: 'Disable Sharing',
    desc: 'Stronger privacy controls for sensitive chats and channels.',
    icon: ShieldOff,
    bg: 'bg-emerald-500',
    gradFrom: '#10B981',
    gradTo: '#3B82F6'
  },
  {
    id: 'icons',
    title: 'Premium App Icons',
    desc: 'Choose from dark purple and glowing Linvogram launcher styles.',
    icon: Smartphone,
    bg: 'bg-purple-600',
    gradFrom: '#7C3AED',
    gradTo: '#0EA5E9'
  },
  {
    id: 'noads',
    title: 'No Ads',
    desc: 'Clean, distraction-free experience in every public channel.',
    icon: Ban,
    bg: 'bg-rose-600',
    gradFrom: '#E11D48',
    gradTo: '#7C3AED'
  }
];

const DOUBLED_LIMITS = [
  ['Groups and Channels', '500', '1000'],
  ['Pinned Chats', '5', '10'],
  ['Public Links', '10', '20'],
  ['Favorite Stickers', '5', '10'],
  ['Bio Length', '70', '140'],
  ['Captions', '1024', '4096'],
  ['Chat Folders', '10', '30'],
  ['Chats per Folder', '100', '200'],
  ['Connected Accounts', '3', '4']
];

const BUSINESS_FEATURES = [
  { icon: MapPin, title: 'Location', desc: 'Display your business location on your profile.' },
  { icon: Clock, title: 'Opening Hours', desc: 'Show customers when you are open for business.' },
  { icon: MessageSquare, title: 'Quick Replies', desc: 'Save shortcuts to reply to messages faster.' },
  { icon: Send, title: 'Greeting Messages', desc: 'Auto-send a welcome message to new chats.' },
  { icon: Clock, title: 'Away Messages', desc: 'Auto-reply when you are offline.' },
  { icon: Link2, title: 'Links to Chat', desc: 'Share linvogram.app/@username invite links.' },
  { icon: FileText, title: 'Start Page', desc: 'Customize what users see before chatting.' },
  { icon: Bot, title: 'Chatbots', desc: 'Automate support & replies in your account.' }
];

const STORIES_FEATURES = [
  { title: 'Priority Order', desc: 'Your stories appear first in the feed.' },
  { title: 'Stealth Mode', desc: 'Hide the fact that you viewed other stories.' },
  { title: 'Higher Quality', desc: 'Upload crisp photos and videos.' },
  { title: 'Permanent View History', desc: 'Check who viewed your stories even after expiry.' },
  { title: 'Longer Captions', desc: 'Write up to 10x longer captions.' }
];

export const PremiumModal: React.FC<Props> = ({ user, onClose }) => {
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_PLANS);
  const [selectedId, setSelectedId] = useState<string>('yearly');
  const [view, setView] = useState<'main' | 'checkout'>('main');
  const [previewIdx, setPreviewIdx] = useState<number | null>(null);
  const [qrValue, setQrValue] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [utrInput, setUtrInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [history, setHistory] = useState<PaymentRecord[]>([]);
  const [toast, setToast] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  };

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'plans'), (snap) => {
      if (!snap.empty) {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as any) }) as SubscriptionPlan)
          .filter((p) => p.active !== false)
          .sort((a, b) => b.durationDays - a.durationDays);
        if (list.length > 0) {
          setPlans(list);
          setSelectedId((prev) => (list.some((x) => x.id === prev) ? prev : list[0].id));
        }
      }
    });
    const q = query(
      collection(db, 'payments'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
    const unsubPay = onSnapshot(
      q,
      (snap) => {
        setHistory(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as PaymentRecord));
      },
      () => {}
    );
    return () => {
      unsub();
      unsubPay();
    };
  }, [user.uid]);

  const activePlan = plans.find((p) => p.id === selectedId) || plans[0];

  const getPerMonth = (p: SubscriptionPlan) => {
    const months = Math.max(1, Math.round(p.durationDays / 30));
    return (p.priceInr / months).toFixed(2);
  };

  const handleStartCheckout = async () => {
    setPreviewIdx(null);
    setView('checkout');
    setStatusMsg('');
    if (BACKEND_URL) {
      try {
        setStatusMsg('Generating FamGateway QR...');
        const res = await fetch(`${BACKEND_URL}/api/create-order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.uid,
            email: user.email,
            planId: activePlan.id,
            planName: activePlan.name,
            amount: activePlan.priceInr,
            durationDays: activePlan.durationDays
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Payment init failed');
        setQrValue(data.upi_intent || data.qr_url || '');
        setStatusMsg('Scan QR to pay — auto-verifying via FamGateway...');
      } catch (err: any) {
        setStatusMsg(err.message);
      }
    } else {
      const upiLink = `upi://pay?pa=merchant@fam&pn=Linvogram&am=${activePlan.priceInr}&cu=INR&tn=${encodeURIComponent(
        `Linvogram ${activePlan.name}`
      )}`;
      setQrValue(upiLink);
      setStatusMsg('FamGateway auto-verify backend connects in final step. You can also submit UTR below.');
    }
  };

  const submitUtr = async () => {
    const clean = utrInput.trim();
    if (clean.length < 6) {
      notify('Enter a valid UTR / Transaction ID');
      return;
    }
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'payments'), {
        userId: user.uid,
        userEmail: user.email,
        planId: activePlan.id,
        planName: activePlan.name,
        amount: activePlan.priceInr,
        utr: clean,
        status: 'pending',
        createdAt: Date.now()
      });
      setUtrInput('');
      notify('UTR submitted! Pending verification.');
    } catch {
      notify('Failed to submit UTR');
    } finally {
      setSubmitting(false);
    }
  };

  const previewPerk = previewIdx !== null ? PERKS[previewIdx] : null;

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col overflow-hidden text-white">
      <style>{`
        @keyframes lvStarFloat {
          0%, 100% { transform: translateY(0) scale(1) rotate(-3deg); }
          50% { transform: translateY(-8px) scale(1.06) rotate(3deg); }
        }
        @keyframes lvTwinkle {
          0%, 100% { opacity: 0.25; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1.25); }
        }
        @keyframes lvSheetUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        @keyframes lvFadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* Top Bar */}
      <div className="px-3 pt-6 pb-2.5 flex items-center gap-2 bg-black/90 backdrop-blur border-b border-white/5 shrink-0 z-20">
        <button
          onClick={() => (view === 'checkout' ? setView('main') : onClose())}
          className="p-2 rounded-full hover:bg-white/10 active:scale-90 transition"
        >
          <ArrowLeft size={21} />
        </button>
        <h2 className="font-bold text-lg flex-1">
          {view === 'checkout' ? 'Subscribe & Pay' : 'Linvogram Premium'}
        </h2>
        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10 active:scale-90 transition">
          <X size={20} />
        </button>
      </div>

      {/* ===================== CHECKOUT QR VIEW ===================== */}
      {view === 'checkout' ? (
        <div
          className="flex-1 overflow-y-auto px-4 py-5 space-y-4"
          style={{ animation: 'lvFadeIn 0.25s ease-out' }}
        >
          <div className="bg-[#141418] rounded-3xl p-5 text-center border border-white/10 space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs bg-[#7C3AED]/20 text-[#C084FC] px-3 py-1 rounded-full font-semibold">
              <Crown size={13} /> {activePlan.name} Plan • ₹{activePlan.priceInr}
            </div>
            {qrValue && (
              <div className="bg-white p-4 rounded-3xl inline-block shadow-2xl">
                <QRCodeSVG
                  value={qrValue}
                  size={200}
                  level="H"
                  imageSettings={{ src: '/logo.jpg', width: 38, height: 38, excavate: true }}
                />
              </div>
            )}
            <div className="flex justify-center gap-2">
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(qrValue);
                  notify('UPI link copied!');
                }}
                className="px-4 py-2 rounded-full bg-white/10 text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition"
              >
                <Copy size={13} /> Copy UPI Link
              </button>
              <a
                href={qrValue || '#'}
                className="px-4 py-2 rounded-full bg-[#7C3AED] text-xs font-semibold active:scale-95 transition"
              >
                Pay via UPI App
              </a>
            </div>
            {statusMsg && (
              <p className="text-xs text-[#C084FC] flex items-center justify-center gap-1.5">
                <Clock size={13} className="shrink-0" /> {statusMsg}
              </p>
            )}
          </div>

          <div className="bg-[#141418] rounded-2xl p-4 space-y-2.5 border border-white/5">
            <div className="text-xs font-semibold text-[#C084FC]">
              Already paid? Submit 12-digit UTR / Ref ID
            </div>
            <input
              value={utrInput}
              onChange={(e) => setUtrInput(e.target.value)}
              placeholder="e.g. 432198765432"
              className="w-full bg-black border border-white/10 focus:border-[#7C3AED] rounded-xl px-3.5 py-2.5 text-sm outline-none"
            />
            <button
              onClick={submitUtr}
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-sm font-bold active:scale-[0.98] transition disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Verify Payment'}
            </button>
          </div>
        </div>
      ) : (
        /* ===================== MAIN PREMIUM PAGE ===================== */
        <div className="flex-1 overflow-y-auto pb-28">
          {/* Glowing Animated Hero Star */}
          <div className="flex flex-col items-center text-center px-6 pt-6 pb-5 relative overflow-hidden">
            <div className="w-44 h-44 rounded-full bg-[#7C3AED]/20 blur-3xl absolute -top-2 pointer-events-none" />
            <div className="relative w-24 h-24 flex items-center justify-center mb-3">
              <Sparkles
                size={16}
                className="text-[#C084FC] absolute top-1 left-2"
                style={{ animation: 'lvTwinkle 2.1s infinite' }}
              />
              <Sparkles
                size={14}
                className="text-[#38BDF8] absolute bottom-2 right-1"
                style={{ animation: 'lvTwinkle 1.8s 0.6s infinite' }}
              />
              <div
                className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-[#6366F1] via-[#9333EA] to-[#EC4899] flex items-center justify-center shadow-2xl shadow-[#7C3AED]/50"
                style={{ animation: 'lvStarFloat 3s ease-in-out infinite' }}
              >
                <Star size={44} className="text-white fill-white" />
              </div>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">Linvogram Premium</h1>
            <p className="text-xs text-[#9A9AA6] mt-1 max-w-xs leading-relaxed">
              {user.isPremium && user.premiumExpiry
                ? `Active until ${new Date(user.premiumExpiry).toLocaleDateString()}`
                : 'Go beyond the limits and unlock dozens of exclusive features by subscribing to Linvogram Premium.'}
            </p>
          </div>

          {/* Plan Selector Radio Card */}
          <div className="px-3 mb-4">
            <div className="bg-[#141418] rounded-2xl overflow-hidden divide-y divide-white/5 border border-white/5">
              {plans.map((p) => {
                const isSel = p.id === activePlan.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`w-full px-4 py-3.5 flex items-center gap-3 text-left transition ${
                      isSel ? 'bg-[#7C3AED]/12' : 'hover:bg-white/5'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                        isSel ? 'border-[#A855F7] bg-[#7C3AED]' : 'border-[#666675]'
                      }`}
                    >
                      {isSel && <Check size={12} className="text-white" strokeWidth={3} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[15px]">{p.name}</span>
                        {p.badgeText && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white">
                            {p.badgeText}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#9A9AA6] mt-0.5">
                        ₹{p.priceInr} / {p.durationDays} days
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#C084FC] shrink-0">
                      ₹{getPerMonth(p)}/mo
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* All Perks List (Every row opens interactive preview sheet!) */}
          <div className="px-3">
            <div className="bg-[#141418] rounded-2xl overflow-hidden divide-y divide-white/5 border border-white/5">
              {PERKS.map((perk, idx) => {
                const Icon = perk.icon;
                return (
                  <button
                    key={perk.id}
                    onClick={() => setPreviewIdx(idx)}
                    className="w-full px-4 py-3 flex items-center gap-3.5 text-left hover:bg-white/5 active:bg-white/10 transition"
                  >
                    <div
                      className={`w-9 h-9 rounded-xl ${perk.bg} flex items-center justify-center shrink-0 shadow`}
                    >
                      <Icon size={18} className="text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-[14.5px]">{perk.title}</div>
                      <div className="text-[12px] text-[#8E8E98] leading-snug mt-0.5">
                        {perk.desc}
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-[#666675] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment History */}
          {history.length > 0 && (
            <div className="px-3 mt-5">
              <div className="text-xs font-semibold text-[#9A9AA6] px-1 mb-2">Payment History</div>
              <div className="bg-[#141418] rounded-2xl overflow-hidden divide-y divide-white/5 border border-white/5">
                {history.map((h) => (
                  <div key={h.id} className="px-4 py-3 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold">
                        {h.planName} — ₹{h.amount}
                      </div>
                      <div className="text-[10.5px] text-[#8E8E98]">UTR: {h.utr || 'Pending'}</div>
                    </div>
                    <span
                      className={`flex items-center gap-1 font-semibold ${
                        h.status === 'paid' ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {h.status === 'paid' ? <CheckCircle2 size={13} /> : <Clock size={13} />}{' '}
                      {h.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-[11px] text-center text-[#666675] px-6 mt-5 leading-relaxed">
            By subscribing to Linvogram Premium you agree to the Terms of Service. Powered by FamGateway UPI.
          </p>
        </div>
      )}

      {/* ===================== STICKY BOTTOM SUBSCRIBE BUTTON ===================== */}
      {view === 'main' && (
        <div className="fixed bottom-0 inset-x-0 p-3 bg-gradient-to-t from-black via-black/95 to-transparent z-30">
          <button
            onClick={handleStartCheckout}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6366F1] via-[#7C3AED] to-[#A855F7] text-white font-bold text-[15px] shadow-2xl shadow-[#7C3AED]/40 active:scale-[0.98] transition"
          >
            Subscribe for ₹{activePlan.priceInr}
          </button>
        </div>
      )}

      {/* ===================== INTERACTIVE PERK PREVIEW SHEET ===================== */}
      {previewPerk && previewIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center"
          onClick={() => setPreviewIdx(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88vh] bg-[#141418] rounded-t-3xl overflow-hidden flex flex-col border-t border-white/10"
            style={{ animation: 'lvSheetUp 0.25s cubic-bezier(0.22, 1, 0.36, 1)' }}
          >
            {/* Gradient Hero Header */}
            <div
              className="relative px-5 pt-6 pb-5 flex flex-col items-center text-center shrink-0"
              style={{
                background: `linear-gradient(135deg, ${previewPerk.gradFrom}, ${previewPerk.gradTo})`
              }}
            >
              <button
                onClick={() => setPreviewIdx(null)}
                className="absolute right-3 top-3 w-8 h-8 rounded-full bg-black/30 flex items-center justify-center"
              >
                <X size={16} />
              </button>
              <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center shadow-xl mb-2">
                <previewPerk.icon size={34} className="text-white" />
              </div>
              <h3 className="text-xl font-extrabold text-white">{previewPerk.title}</h3>
              <p className="text-xs text-white/90 mt-1 max-w-xs">{previewPerk.desc}</p>
            </div>

            {/* Sheet Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {previewPerk.type === 'limits' ? (
                <div className="space-y-2">
                  {DOUBLED_LIMITS.map(([label, free, pro]) => (
                    <div key={label} className="space-y-1">
                      <div className="text-xs font-semibold text-white">{label}</div>
                      <div className="grid grid-cols-2 rounded-xl overflow-hidden text-xs font-bold">
                        <div className="bg-[#23232B] px-3 py-2 flex justify-between text-[#9A9AA6]">
                          <span>Free</span> <span>{free}</span>
                        </div>
                        <div className="bg-gradient-to-r from-[#7C3AED] to-[#A855F7] px-3 py-2 flex justify-between text-white">
                          <span>Premium</span> <span>{pro}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : previewPerk.type === 'business' ? (
                <div className="space-y-2">
                  {BUSINESS_FEATURES.map((b) => (
                    <div
                      key={b.title}
                      className="flex items-center gap-3 bg-[#1C1C23] rounded-xl px-3 py-2.5"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#7C3AED]/25 text-[#C084FC] flex items-center justify-center shrink-0">
                        <b.icon size={16} />
                      </div>
                      <div>
                        <div className="text-xs font-bold">{b.title}</div>
                        <div className="text-[11px] text-[#8E8E98]">{b.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : previewPerk.type === 'stories' ? (
                <div className="space-y-2">
                  {STORIES_FEATURES.map((s) => (
                    <div
                      key={s.title}
                      className="flex items-center gap-3 bg-[#1C1C23] rounded-xl px-3 py-2.5"
                    >
                      <Sparkles size={16} className="text-[#A855F7] shrink-0" />
                      <div>
                        <div className="text-xs font-bold">{s.title}</div>
                        <div className="text-[11px] text-[#8E8E98]">{s.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-[#1C1C23] rounded-2xl p-5 text-center space-y-2">
                  <div className="text-sm font-bold text-[#C084FC]">
                    Included with Linvogram Premium
                  </div>
                  <p className="text-xs text-[#9A9AA6] leading-relaxed">
                    Unlock {previewPerk.title} immediately across your account when you activate any
                    Premium plan below.
                  </p>
                </div>
              )}
            </div>

            {/* Prev / Dots / Next + Subscribe */}
            <div className="p-3 bg-[#0E0E13] border-t border-white/5 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between px-2">
                <button
                  onClick={() => setPreviewIdx((previewIdx - 1 + PERKS.length) % PERKS.length)}
                  className="p-1.5 rounded-full bg-white/10 active:scale-90 transition"
                >
                  <ChevronLeft size={18} />
                </button>
                <div className="flex gap-1">
                  {PERKS.map((p, i) => (
                    <span
                      key={p.id}
                      className={`h-1.5 rounded-full transition-all ${
                        i === previewIdx ? 'w-4 bg-[#A855F7]' : 'w-1.5 bg-white/20'
                      }`}
                    />
                  ))}
                </div>
                <button
                  onClick={() => setPreviewIdx((previewIdx + 1) % PERKS.length)}
                  className="p-1.5 rounded-full bg-white/10 active:scale-90 transition"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
              <button
                onClick={handleStartCheckout}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] via-[#7C3AED] to-[#A855F7] text-white font-bold text-sm active:scale-[0.98] transition"
              >
                Subscribe for ₹{activePlan.priceInr}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-[#23232B] text-white text-xs px-4 py-2 rounded-full flex items-center gap-1.5 shadow-xl z-50">
          <Check size={14} className="text-emerald-400" /> {toast}
        </div>
      )}
    </div>
  );
};