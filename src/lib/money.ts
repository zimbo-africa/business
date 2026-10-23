/** Monetary values are safe integer cents; decimal input is parsed as text. */
export function parseMoneyToCents(text: string): number {
  const input = text.trim();
  if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(input)) {
    throw new TypeError('Invalid monetary text. Use 12,50 or 1.234,56.');
  }
  const negative = input.startsWith('-');
  const unsigned = negative ? input.slice(1) : input;
  const [whole, fraction = ''] = unsigned.replaceAll('.', '').split(',');
  const digits = (whole + fraction.padEnd(2, '0')).replace(/^0+(?=\d)/, '');
  const maximum = String(Number.MAX_SAFE_INTEGER);
  if (digits.length > maximum.length || (digits.length === maximum.length && digits > maximum)) {
    throw new RangeError('Amount exceeds safe integer cents.');
  }
  const cents = Number(digits);
  return negative && cents !== 0 ? -cents : cents;
}

/** Returns decimal text without grouping or a currency symbol. */
export function centsToText(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError('Cents must be a safe integer.');
  }
  const digits = String(Math.abs(cents)).padStart(3, '0');
  return `${cents < 0 ? '-' : ''}${digits.slice(0, -2)},${digits.slice(-2)}`;
}

/** Formats BRL without converting cents into a fractional number. */
export function formatMoney(cents: number): string {
  const text = centsToText(cents);
  const negative = text.startsWith('-');
  const unsigned = negative ? text.slice(1) : text;
  const [whole, fraction] = unsigned.split(',');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}R$\u00a0${grouped},${fraction}`;
}
