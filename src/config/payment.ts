/**
 * Single configurable UPI handle & payment constants for ReelChitra.
 * Update UPI_ID here to change the destination handle across the entire app.
 */
export const UPI_ID = '9324836783@ybl';
export const UPI_MERCHANT_NAME = 'ReelChitra';
export const PLAN_PRICE_INR = 49;

export function maskUpiId(upiId: string): string {
  const [localPart, domain] = upiId.split('@');
  if (!localPart || !domain) return '••••••@upi';
  if (localPart.length <= 4) {
    return `${localPart.slice(0, 1)}•••@${domain}`;
  }
  const head = localPart.slice(0, 4);
  const tail = localPart.slice(-2);
  return `${head}••••${tail}@${domain}`;
}

export const MASKED_UPI_ID = maskUpiId(UPI_ID);

export const UPI_PRIVACY_NOTE =
  'For privacy, full UPI ID is masked on screen. Use Pay ₹49 via UPI or Copy UPI ID.';

export function buildUpiIntentUrl(schemePrefix = 'upi://pay'): string {
  const params = new URLSearchParams({
    pa: UPI_ID,
    pn: UPI_MERCHANT_NAME,
    am: String(PLAN_PRICE_INR),
    cu: 'INR',
    tn: 'ReelChitra Creator Plan',
  });
  return `${schemePrefix}?${params.toString()}`;
}
