import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, orderBy } from 'firebase/firestore';
import { QRCodeSVG } from 'qrcode.react';
import { Crown, X, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { db, BACKEND_URL } from '../firebase';
import { PaymentRecord, SubscriptionPlan, UserProfile } from '../types';

interface Props {
  user: UserProfile;
  onClose: () => void;
}

const DEFAULT_PLANS: SubscriptionPlan[] = [
  { id: 'monthly', name: 'Monthly', durationDays: 30, priceInr: 99, badgeText: 'Starter', active: true },
  { id: '3months', name: '3 Months', durationDays: 90, priceInr: 249, badgeText: 'Popular', active: true },
  { id: '6months', name: '6 Months', durationDays: 180, priceInr: 449, badgeText: 'Save 25%', active: true },
  { id: 'yearly', name: 'Yearly', durationDays: 365, priceInr: 799, badgeText: 'Best Value', active: true }
];

export const PremiumModal: React.FC<Props> = ({ user, onClose }) => {
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_PLANS);
  const [selected, setSelected] = useState<SubscriptionPlan | null>(null);
  const [qrValue, setQrValue] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [history, setHistory] = useState<PaymentRecord[]>([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'plans'), (snap) => {
      if (!snap.empty) {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as any) }) as SubscriptionPlan)
          .filter((p) => p.active !== false)
          .sort((a, b) => a.durationDays - b.durationDays);
        if (list.length > 0) setPlans(list);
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
      () => {
        // index may not exist yet
      }
    );
    return () => {
      unsub();
      unsubPay();
    };
  }, [user.uid]);

  const handleSubscribe = async (plan: SubscriptionPlan) => {
    setSelected(plan);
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
            planId: plan.id,
            planName: plan.name,
            amount: plan.priceInr,
            durationDays: plan.durationDays
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Payment init failed');
        setQrValue(data.upi_intent || data.qr_url || '');
        setStatusMsg('Scan QR to pay. Auto-verifying via FamGateway...');
      } catch (err: any) {
        setStatusMsg(err.message);
      }
    } else {
      // Preview dynamic UPI QR until FamGateway Flask backend URL is connected in final step
      const upiLink = `upi://pay?pa=merchant@fam&pn=Linvogram&am=${plan.priceInr}&cu=INR&tn=${encodeURIComponent(
        `Linvogram ${plan.name}`
      )}`;
      setQrValue(upiLink);
      setStatusMsg('Demo QR ready — FamGateway auto-verify backend will be connected in final step.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#12121D] border border-[#26263E] rounded-t-3xl sm:rounded-3xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#C084FC] flex items-center justify-center">
              <Crown size={18} className="text-white" />
            </div>
            <div>
              <h2 className="font-bold text-base">Linvogram Premium</h2>
              <p className="text-[11px] text-[#9494B0]">
                {user.isPremium && user.premiumExpiry
                  ? `Active until ${new Date(user.premiumExpiry).toLocaleDateString()}`
                  : 'Unlock glowing name, animated emojis & Last Seen'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-full bg-[#181827] text-[#9494B0]">
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4 text-xs">
          {[
            'See Everyone Last Seen',
            'Glowing Name & Ring',
            'Animated Emojis Pack',
            'Business Auto-Replies'
          ].map((perk) => (
            <div key={perk} className="flex items-center gap-1.5 bg-[#181827] border border-[#26263E] rounded-xl px-2.5 py-2">
              <Sparkles size={13} className="text-[#A855F7] shrink-0" />
              <span className="text-[11px]">{perk}</span>
            </div>
          ))}
        </div>

        {!selected ? (
          <div className="space-y-2.5">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="bg-[#181827] border border-[#26263E] hover:border-[#7C3AED] rounded-2xl p-3.5 flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{plan.name}</span>
                    {plan.badgeText && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#7C3AED]/25 text-[#C084FC]">
                        {plan.badgeText}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#9494B0] mt-0.5">{plan.durationDays} days validity</div>
                </div>
                <button
                  onClick={() => handleSubscribe(plan)}
                  className="bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white text-xs font-semibold px-3.5 py-2 rounded-xl"
                >
                  ₹{plan.priceInr}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-[#181827] border border-[#26263E] rounded-2xl p-4 text-center space-y-3">
            <div className="text-sm font-semibold">
              {selected.name} — ₹{selected.priceInr}
            </div>
            {qrValue && (
              <div className="bg-white p-3 rounded-2xl inline-block">
                <QRCodeSVG value={qrValue} size={180} />
              </div>
            )}
            {statusMsg && (
              <div className="text-xs text-[#C084FC] flex items-center justify-center gap-1.5">
                <Clock size={13} /> {statusMsg}
              </div>
            )}
            <button
              onClick={() => {
                setSelected(null);
                setQrValue('');
              }}
              className="w-full py-2 text-xs text-[#9494B0] bg-[#12121D] rounded-xl border border-[#26263E]"
            >
              Choose another plan
            </button>
          </div>
        )}

        {history.length > 0 && (
          <div className="mt-5">
            <h3 className="text-xs font-semibold text-[#9494B0] mb-2">Payment History</h3>
            <div className="space-y-1.5">
              {history.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-xs bg-[#181827] border border-[#26263E] rounded-xl px-3 py-2"
                >
                  <div>
                    <div className="font-medium">{p.planName} — ₹{p.amount}</div>
                    <div className="text-[10px] text-[#9494B0]">UTR: {p.utr || 'Pending'}</div>
                  </div>
                  <span className="flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 size={13} /> {p.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
