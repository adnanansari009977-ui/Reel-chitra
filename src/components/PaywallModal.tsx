import React, { useState } from 'react';
import { Calendar, Check, Copy, Crown, ExternalLink, Info, ShieldCheck, Smartphone, X } from 'lucide-react';
import {
  buildUpiIntentUrl,
  MASKED_UPI_ID,
  UPI_ID,
  UPI_PRIVACY_NOTE,
} from '../config/payment';
import { formatSubscriptionDate, SubscriptionState } from '../utils/subscription';

interface PaywallModalProps {
  isOpen: boolean;
  trialRemaining: number;
  subscription: SubscriptionState;
  onClose: () => void;
  onActivatePro: (utr: string) => void;
  onResetTrialDemo: () => void;
}

const DEFAULT_UPI_INTENT_URL = buildUpiIntentUrl('upi://pay');

type PaymentAppId = 'GPay' | 'PhonePe' | 'Paytm' | 'BHIM';

const PAYMENT_APPS: Array<{
  id: PaymentAppId;
  label: string;
  schemeUrl: string;
  activeBadgeClass: string;
}> = [
  {
    id: 'GPay',
    label: 'GPay',
    schemeUrl: buildUpiIntentUrl('tez://upi/pay'),
    activeBadgeClass:
      'border-sky-400/75 bg-sky-500/20 text-sky-100 shadow-[0_0_16px_-4px_rgba(56,189,248,0.55)]',
  },
  {
    id: 'PhonePe',
    label: 'PhonePe',
    schemeUrl: buildUpiIntentUrl('phonepe://pay'),
    activeBadgeClass:
      'border-purple-400/75 bg-purple-500/20 text-purple-100 shadow-[0_0_16px_-4px_rgba(168,85,247,0.55)]',
  },
  {
    id: 'Paytm',
    label: 'Paytm',
    schemeUrl: buildUpiIntentUrl('paytmmp://pay'),
    activeBadgeClass:
      'border-cyan-400/75 bg-cyan-500/20 text-cyan-100 shadow-[0_0_16px_-4px_rgba(34,211,238,0.55)]',
  },
  {
    id: 'BHIM',
    label: 'BHIM',
    schemeUrl: DEFAULT_UPI_INTENT_URL,
    activeBadgeClass:
      'border-amber-400/75 bg-amber-500/20 text-amber-100 shadow-[0_0_16px_-4px_rgba(245,158,11,0.55)]',
  },
];

function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export const PaywallModal: React.FC<PaywallModalProps> = ({
  isOpen,
  trialRemaining,
  subscription,
  onClose,
  onActivatePro,
  onResetTrialDemo,
}) => {
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [utrInput, setUtrInput] = useState('');
  const [utrError, setUtrError] = useState<string | null>(null);
  const [selectedApp, setSelectedApp] = useState<PaymentAppId | null>(null);
  const [desktopHint, setDesktopHint] = useState(false);

  if (!isOpen) return null;

  const { isPro, isExpired, utr, activatedAt, expiresAt, daysRemaining } = subscription;

  const activeAppConfig =
    PAYMENT_APPS.find((app) => app.id === selectedApp) ?? null;
  const activeUpiUrl = activeAppConfig?.schemeUrl ?? DEFAULT_UPI_INTENT_URL;

  const triggerDeepLink = (url: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSelectPaymentApp = (app: (typeof PAYMENT_APPS)[number]) => {
    setSelectedApp(app.id);

    if (isMobileBrowser()) {
      setDesktopHint(false);
      triggerDeepLink(app.schemeUrl);
    } else {
      setDesktopHint(true);
    }
  };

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
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative my-auto w-full max-w-md rounded-2xl border border-amber-400/35 bg-[#12182D]/95 p-6 text-slate-100 shadow-[0_24px_70px_-15px_rgba(245,158,11,0.28),0_0_40px_-15px_rgba(168,85,247,0.35)] backdrop-blur-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Header */}
        <div className="pr-8">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${
              isExpired
                ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                : isPro
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : trialRemaining === 0
                    ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                    : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
            }`}
          >
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isPro
                ? `Active · ${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} remaining`
                : isExpired
                  ? `Expired on ${formatSubscriptionDate(expiresAt)}`
                  : trialRemaining === 0
                    ? 'Free Trial Completed (0/3 videos left)'
                    : `Free Trial: ${trialRemaining}/3 videos left`}
            </span>
          </span>

          <h2
            id="creator-plan-title"
            className="mt-3 font-display text-2xl font-bold tracking-tight text-white"
          >
            <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent">
              ₹49/month
            </span>{' '}
            Creator Plan
          </h2>

          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            {isExpired
              ? 'Your 30-day subscription period has ended. A new ₹49/month subscription is required to continue using ReelChitra.'
              : 'Unlock 30 days of unlimited video-to-photo cover extraction, viral captions, and Reels growth tips.'}
          </p>
        </div>

        {/* Feature Checklist inside subtle dark rows */}
        <ul className="mt-5 space-y-2 text-xs sm:text-[13px] text-slate-200">
          <li className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>Unlimited 4-frame cover photo extraction &amp; PNG downloads</span>
          </li>
          <li className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>Pro Caption Styles (Bold Punchy, Highlight Accent &amp; Color Themes)</span>
          </li>
          <li className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>Timed Auto Captions (.SRT) + 12 Hindi, Hinglish &amp; English captions</span>
          </li>
          <li className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>15 trending Reels/Shorts hashtags &amp; audio timing tips</span>
          </li>
        </ul>

        {isPro ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-sm text-emerald-100 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">Creator Profile · Plan Active</span>
                <span className="font-mono text-xs font-semibold tabular-nums text-emerald-300">
                  {daysRemaining} / 30 days left
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-emerald-400/20 pt-2.5 text-xs">
                <div>
                  <span className="block text-emerald-300/80">Activated</span>
                  <span className="font-medium text-white tabular-nums">
                    {formatSubscriptionDate(activatedAt)}
                  </span>
                </div>
                <div>
                  <span className="block text-emerald-300/80">Valid Until</span>
                  <span className="inline-flex items-center gap-1 font-medium text-white tabular-nums">
                    <Calendar className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                    {formatSubscriptionDate(expiresAt)}
                  </span>
                </div>
              </div>
              {utr && (
                <p className="border-t border-emerald-400/20 pt-2 text-xs font-mono text-emerald-200">
                  UTR Reference: {utr}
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
                className="text-xs font-medium text-slate-400 hover:text-slate-200 underline underline-offset-2 cursor-pointer"
              >
                Reset Trial (Dev Test)
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:brightness-110 transition-all cursor-pointer"
              >
                Continue Creating
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-3.5">
            {isExpired && (
              <div
                role="alert"
                className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200"
              >
                30-day validity ended{expiresAt ? ` (${formatSubscriptionDate(expiresAt)})` : ''}. Pay ₹49 via UPI below to renew for another 30 days.
              </div>
            )}

            {/* Dynamic Selected Payment App Status & Instruction Notice */}
            {selectedApp && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100"
              >
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                <span>
                  {desktopHint ? (
                    <>
                      <span className="font-semibold text-white">Selected {selectedApp}</span>
                      {' — '}Desktop browsers can&apos;t launch mobile UPI apps directly. Tap{' '}
                      <span className="font-semibold text-amber-300">Copy UPI ID</span>, pay ₹49 to{' '}
                      <span className="font-mono font-semibold text-amber-300">{MASKED_UPI_ID}</span> in {selectedApp} on your phone, and enter your UTR below.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-white">Selected {selectedApp}</span>
                      {' — '}Pay ₹49 via UPI (or tap Copy UPI ID for <span className="font-mono font-semibold text-amber-300">{MASKED_UPI_ID}</span>) and enter your UTR number below to unlock.
                    </>
                  )}
                </span>
              </div>
            )}

            {/* Primary Direct UPI Intent CTA */}
            <a
              href={activeUpiUrl}
              onClick={(e) => {
                if (!isMobileBrowser()) {
                  e.preventDefault();
                  setDesktopHint(true);
                  if (!selectedApp) {
                    setSelectedApp('GPay');
                  }
                }
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-orange-500/25 hover:brightness-110 active:scale-[0.99] transition-all"
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              <span>
                {selectedApp
                  ? `${isExpired ? 'Renew' : 'Pay'} ₹49 via ${selectedApp}`
                  : isExpired
                    ? 'Renew ₹49 via UPI'
                    : 'Pay ₹49 via UPI'}
              </span>
              <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
            </a>

            {/* Masked UPI ID Inset Dark Card + Privacy Note */}
            <div className="rounded-xl border border-white/10 bg-[#0B0F1E]/90 px-3.5 py-3 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="block text-[11px] font-medium text-slate-400">
                    Manual UPI handle (₹49 / 30 days)
                  </span>
                  <span className="font-mono text-sm font-semibold text-amber-300">
                    {MASKED_UPI_ID}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedUpi ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-300">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy UPI ID</span>
                    </>
                  )}
                </button>
              </div>
              <p className="flex items-start gap-1.5 border-t border-white/10 pt-2 text-[11px] leading-snug text-slate-400">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>{UPI_PRIVACY_NOTE}</span>
              </p>
            </div>

            {/* UTR / Reference Confirmation Form */}
            <form onSubmit={handleConfirmPayment} className="space-y-2.5 border-t border-white/10 pt-3.5">
              <label
                htmlFor="upi-utr-input"
                className="block text-xs font-medium text-slate-300"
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
                  className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0B0F1E] px-3 py-2.5 text-sm font-mono text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-orange-500 via-rose-500 to-purple-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-500/20 hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isExpired ? 'Renew Pro' : 'Unlock Pro'}
                </button>
              </div>
              {utrError && (
                <p className="text-xs text-rose-300" role="alert">
                  {utrError}
                </p>
              )}
            </form>

            {/* Interactive Payment App Buttons + Understated Dev Reset */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Choose UPI app">
                {PAYMENT_APPS.map((app) => {
                  const isSelected = selectedApp === app.id;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectPaymentApp(app)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? app.activeBadgeClass
                          : 'border-white/15 bg-white/[0.06] text-slate-200 hover:border-amber-400/50 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3" aria-hidden="true" />}
                      <span>{app.label}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  onResetTrialDemo();
                  onClose();
                }}
                className="font-medium text-slate-400 hover:text-slate-200 underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reset Trial (Dev Test)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
