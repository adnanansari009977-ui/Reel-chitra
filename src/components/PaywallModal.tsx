import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Smartphone, X } from 'lucide-react';

interface PaywallModalProps {
  isOpen: boolean;
  trialRemaining: number;
  isPro: boolean;
  proUtr: string;
  onClose: () => void;
  onActivatePro: (utr: string) => void;
  onResetTrialDemo: () => void;
}

const UPI_ID = '9324836783@ybl';
const UPI_INTENT_URL = 'upi://pay?pa=9324836783@ybl&pn=ReelChitra&am=49&cu=INR';

export const PaywallModal: React.FC<PaywallModalProps> = ({
  isOpen,
  trialRemaining,
  isPro,
  proUtr,
  onClose,
  onActivatePro,
  onResetTrialDemo,
}) => {
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [utrInput, setUtrInput] = useState('');
  const [utrError, setUtrError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopyUpi = async () => {
    await navigator.clipboard.writeText(UPI_ID);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 1600);
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = utrInput.trim();
    if (cleaned.length < 6 || !/^[a-zA-Z0-9-]+$/.test(cleaned)) {
      setUtrError('Enter a valid 6–22 character UTR or UPI reference number.');
      return;
    }
    setUtrError(null);
    setUtrInput('');
    onActivatePro(cleaned);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="creator-plan-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto"
    >
      <div className="relative my-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="pr-8">
          <p className="text-xs font-medium text-orange-600">
            {isPro
              ? 'Creator Plan Active'
              : trialRemaining === 0
                ? 'Free Trial Completed (0/3 videos left)'
                : `Free Trial: ${trialRemaining}/3 videos left`}
          </p>
          <h2
            id="creator-plan-title"
            className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900"
          >
            ₹49/month Creator Plan
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Unlock unlimited video-to-photo cover extraction, viral captions, and Reels growth tips.
          </p>
        </div>

        <ul className="mt-4 space-y-2 border-y border-slate-100 py-4 text-sm text-slate-700">
          <li className="flex items-start gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>Unlimited 4-frame cover photo extraction & PNG downloads</span>
          </li>
          <li className="flex items-start gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>5 Hindi & Hinglish thumbnail text hooks per video</span>
          </li>
          <li className="flex items-start gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>12 viral captions (4 Hindi, 4 Hinglish, 4 English)</span>
          </li>
          <li className="flex items-start gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>15 trending Reels/Shorts hashtags & audio timing tips</span>
          </li>
        </ul>

        {isPro ? (
          <div className="mt-5 space-y-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 space-y-1">
              <p className="font-semibold">Creator Plan Pro is unlocked on this device.</p>
              {proUtr && (
                <p className="text-xs font-mono text-emerald-800">
                  Reference: {proUtr}
                </p>
              )}
            </div>
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  onResetTrialDemo();
                  onClose();
                }}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 underline underline-offset-2 cursor-pointer"
              >
                Reset to 3/3 Free Trial
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Continue Creating
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* Primary Direct UPI Intent CTA */}
            <a
              href={UPI_INTENT_URL}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-sm font-semibold text-white hover:bg-orange-700 active:scale-[0.99] transition-all"
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              <span>Pay ₹49 via UPI</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
            </a>

            {/* Copy UPI ID Box */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-neutral-50 px-3.5 py-2.5">
              <div className="min-w-0">
                <span className="block text-[11px] font-medium text-slate-500">
                  Or pay manually to UPI ID (₹49)
                </span>
                <span className="font-mono text-sm font-semibold text-slate-900 select-all">
                  {UPI_ID}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedUpi ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span className="text-emerald-700">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy UPI ID</span>
                  </>
                )}
              </button>
            </div>

            {/* UTR / Reference Confirmation Form */}
            <form onSubmit={handleConfirmPayment} className="space-y-2.5 border-t border-slate-100 pt-4">
              <label
                htmlFor="upi-utr-input"
                className="block text-xs font-medium text-slate-700"
              >
                Confirm payment — Enter UTR / UPI Reference No.
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="upi-utr-input"
                  type="text"
                  value={utrInput}
                  onChange={(e) => {
                    setUtrInput(e.target.value);
                    if (utrError) setUtrError(null);
                  }}
                  placeholder="e.g. 412345678901"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-orange-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Unlock Pro
                </button>
              </div>
              {utrError && (
                <p className="text-xs text-red-600" role="alert">
                  {utrError}
                </p>
              )}
            </form>

            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>GPay · PhonePe · Paytm · BHIM</span>
              {trialRemaining < 3 && (
                <button
                  type="button"
                  onClick={() => {
                    onResetTrialDemo();
                    onClose();
                  }}
                  className="font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                >
                  Reset 3/3 Trial
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
