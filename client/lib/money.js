/**
 * Money is stored as integers in minor units (cents, paisa...). The currency's own
 * number of decimals is used, so 4999 USD → "$49.99" and 4999 JPY → "¥4,999".
 */
export function minorDigits(currency) {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits;
  } catch {
    return 2;
  }
}

export function formatMoney(minor, currency = "USD", locale) {
  if (minor === null || minor === undefined) return "—";
  const digits = minorDigits(currency);
  const major = minor / 10 ** digits;
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(major);
  } catch {
    return `${major.toFixed(digits)} ${currency}`;
  }
}

/** "49.99" (what a person types) → 4999, or null if it isn't a valid amount. */
export function parseMoney(text, currency = "USD") {
  const digits = minorDigits(currency);
  const s = String(text ?? "")
    .trim()
    .replace(/,/g, "");
  const pattern = digits === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{1,${digits}})?$`);
  if (!pattern.test(s)) return null;
  return Math.round(Number(s) * 10 ** digits);
}
