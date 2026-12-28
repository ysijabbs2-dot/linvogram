import React, { useEffect, useState } from 'react';
import {
  collection,
  getDocs,
  query,
  where,
  doc,
  updateDoc,
  setDoc,
  deleteDoc,
  onSnapshot
} from 'firebase/firestore';
import { BadgeCheck, Crown, Plus, Trash2, X, Search, Ban } from 'lucide-react';
import { db } from '../firebase';
import { SubscriptionPlan } from '../types';

interface Props {
  onClose: () => void;
}

export const AdminPanel: React.FC<Props> = ({ onClose }) => {
  const [tab, setTab] = useState<'verify' | 'plans'>('verify');
  const [usernameSearch, setUsernameSearch] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState('99');
  const [planDays, setPlanDays] = useState('30');
  const [planBadge, setPlanBadge] = useState('');

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'plans'), (snap) => {
      setPlans(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as SubscriptionPlan));
    });
    return () => unsub();
  }, []);

  const toggleEntityVerify = async (action: 'verify' | 'premium' | 'ban') => {
    setVerifyMsg('');
    const clean = usernameSearch.replace(/^@/, '').trim().toLowerCase();
    if (!clean) {
      setVerifyMsg('Enter a @username first.');
      return;
    }

    // Check users first
    const userQ = query(collection(db, 'users'), where('username', '==', clean));
    const userSnap = await getDocs(userQ);
    if (!userSnap.empty) {
      const uDoc = userSnap.docs[0];
      const data = uDoc.data() as any;
      if (action === 'verify') {
        await updateDoc(doc(db, 'users', uDoc.id), { isVerified: !data.isVerified });
        setVerifyMsg(`@${clean} Blue Tick ${!data.isVerified ? 'ENABLED' : 'REMOVED'}.`);
      } else if (action === 'premium') {
        const next = !data.isPremium;
        await updateDoc(doc(db, 'users', uDoc.id), {
          isPremium: next,
          premiumExpiry: next ? Date.now() + 30 * 86400000 : null
        });
        setVerifyMsg(`@${clean} Premium ${next ? 'ACTIVATED (30d)' : 'REMOVED'}.`);
      } else {
        await updateDoc(doc(db, 'users', uDoc.id), { isBanned: !data.isBanned });
        setVerifyMsg(`@${clean} ${!data.isBanned ? 'BANNED' : 'UNBANNED'}.`);
      }
      return;
    }

    // Otherwise check groups / channels
    const chatQ = query(collection(db, 'chats'), where('username', '==', clean));
    const chatSnap = await getDocs(chatQ);
    if (!chatSnap.empty) {
      const cDoc = chatSnap.docs[0];
      const data = cDoc.data() as any;
      await updateDoc(doc(db, 'chats', cDoc.id), { isVerified: !data.isVerified });
      setVerifyMsg(`Group/Channel @${clean} Blue Tick ${!data.isVerified ? 'ENABLED' : 'REMOVED'}.`);
      return;
    }

    setVerifyMsg(`No user, group or channel found for @${clean}`);
  };

  const addPlan = async () => {
    if (!planName.trim()) return;
    const id = planName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    await setDoc(doc(db, 'plans', id), {
      name: planName.trim(),
      priceInr: Number(planPrice) || 99,
      durationDays: Number(planDays) || 30,
      badgeText: planBadge.trim(),
      active: true
    });
    setPlanName('');
    setPlanBadge('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-[#12121D] border border-[#26263E] rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base">Admin Panel</h2>
          <button onClick={onClose} className="p-2 rounded-full bg-[#181827]">
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setTab('verify')}
            className={`py-2 rounded-xl text-xs font-semibold ${
              tab === 'verify' ? 'bg-[#7C3AED] text-white' : 'bg-[#181827] text-[#9494B0]'
            }`}
          >
            @Verify & Users
          </button>
          <button
            onClick={() => setTab('plans')}
            className={`py-2 rounded-xl text-xs font-semibold ${
              tab === 'plans' ? 'bg-[#7C3AED] text-white' : 'bg-[#181827] text-[#9494B0]'
            }`}
          >
            Plans & Pricing
          </button>
        </div>

        {tab === 'verify' ? (
          <div className="space-y-3">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-3 text-[#9494B0]" />
              <input
                value={usernameSearch}
                onChange={(e) => setUsernameSearch(e.target.value)}
                placeholder="Enter @username (user/group/channel)"
                className="w-full bg-[#181827] border border-[#26263E] rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => toggleEntityVerify('verify')}
                className="bg-[#38BDF8]/20 border border-[#38BDF8]/40 text-[#38BDF8] py-2.5 rounded-xl text-xs font-medium flex flex-col items-center gap-1"
              >
                <BadgeCheck size={16} /> Blue Tick
              </button>
              <button
                onClick={() => toggleEntityVerify('premium')}
                className="bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-[#C084FC] py-2.5 rounded-xl text-xs font-medium flex flex-col items-center gap-1"
              >
                <Crown size={16} /> Premium
              </button>
              <button
                onClick={() => toggleEntityVerify('ban')}
                className="bg-red-500/20 border border-red-500/40 text-red-300 py-2.5 rounded-xl text-xs font-medium flex flex-col items-center gap-1"
              >
                <Ban size={16} /> Ban/Unban
              </button>
            </div>
            {verifyMsg && (
              <div className="text-xs text-[#C084FC] bg-[#181827] border border-[#26263E] rounded-xl p-3">
                {verifyMsg}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="bg-[#181827] border border-[#26263E] rounded-2xl p-3 space-y-2">
              <input
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                placeholder="Plan name (e.g. Monthly)"
                className="w-full bg-[#12121D] border border-[#26263E] rounded-xl px-3 py-2 text-xs outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={planPrice}
                  onChange={(e) => setPlanPrice(e.target.value)}
                  placeholder="Price ₹"
                  className="bg-[#12121D] border border-[#26263E] rounded-xl px-3 py-2 text-xs outline-none"
                />
                <input
                  type="number"
                  value={planDays}
                  onChange={(e) => setPlanDays(e.target.value)}
                  placeholder="Days"
                  className="bg-[#12121D] border border-[#26263E] rounded-xl px-3 py-2 text-xs outline-none"
                />
              </div>
              <input
                value={planBadge}
                onChange={(e) => setPlanBadge(e.target.value)}
                placeholder="Badge (optional, e.g. Best Value)"
                className="w-full bg-[#12121D] border border-[#26263E] rounded-xl px-3 py-2 text-xs outline-none"
              />
              <button
                onClick={addPlan}
                className="w-full bg-[#7C3AED] text-white py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1"
              >
                <Plus size={14} /> Add / Update Plan
              </button>
            </div>

            <div className="space-y-2">
              {plans.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between bg-[#181827] border border-[#26263E] rounded-xl px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold">
                      {p.name} — ₹{p.priceInr}
                    </div>
                    <div className="text-[10px] text-[#9494B0]">{p.durationDays} days</div>
                  </div>
                  <button
                    onClick={() => deleteDoc(doc(db, 'plans', p.id))}
                    className="p-1.5 text-red-400"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
