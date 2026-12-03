// -----------------------------------------------------------------------------
// The configuration typed in Gladys, read strictly. An option out of its
// bounds is brought back inside them; an empty or unreadable one takes its
// default. The key, the sender number and the allowed numbers are checked
// here; what is wrong is said by a code (`issues`), never by echoing the value.
// -----------------------------------------------------------------------------

import { ACCENT_MODES, BOUNDS, CONFIG, DEFAULTS } from './constants.js';
import { PhoneError, normalizePhone, parseRecipients } from './phone.js';

/** A strict integer option: '' or text = the default; a decimal refused; bounded. */
export function integerOption(raw, key) {
  const [min, max] = BOUNDS[key];
  let n;
  if (typeof raw === 'number') n = raw;
  else if (typeof raw === 'string' && /^\s*-?\d+\s*$/.test(raw)) n = Number(raw);
  if (!Number.isInteger(n)) return DEFAULTS[key];
  return Math.min(max, Math.max(min, n));
}

/**
 * The API key of a Clickatell integration: printable ASCII only, 8 to 200
 * characters, never CR, LF, a control or a space (it goes in a header).
 */
export const validKey = (key) => typeof key === 'string' && /^[\x21-\x7e]{8,200}$/.test(key);

/**
 * The sender (`from`): a number of a two-way integration of the Clickatell
 * account, in the international format. Empty: Clickatell picks the number
 * (1-way). Returned as "+<digits>", or undefined when it does not read.
 */
export function senderOf(raw) {
  try {
    return normalizePhone(raw);
  } catch (err) {
    if (!(err instanceof PhoneError)) throw err;
    return undefined;
  }
}

export function normalizeConfig(raw = {}) {
  const issues = [];
  const apiKey = typeof raw[CONFIG.API_KEY] === 'string' ? raw[CONFIG.API_KEY].trim() : '';
  if (!apiKey) issues.push('no_key');
  else if (!validKey(apiKey)) issues.push('bad_key');

  const typed = typeof raw[CONFIG.FROM] === 'string' ? raw[CONFIG.FROM].trim() : '';
  const sender = typed ? senderOf(typed) : '';
  if (sender === undefined) issues.push('bad_sender');

  let recipients = [];
  try {
    recipients = parseRecipients(raw[CONFIG.RECIPIENTS]);
  } catch (err) {
    if (!(err instanceof PhoneError)) throw err;
    issues.push('bad_recipients');
  }
  if (!recipients.length && !issues.includes('bad_recipients')) issues.push('no_recipients');

  const accents = ACCENT_MODES.includes(raw[CONFIG.ACCENTS])
    ? raw[CONFIG.ACCENTS]
    : DEFAULTS[CONFIG.ACCENTS];
  const bad = (code) => issues.includes(code);
  return {
    apiKey: bad('bad_key') ? '' : apiKey,
    sender: sender ?? '',
    recipients,
    maxPerDay: integerOption(raw[CONFIG.MAX_PER_DAY], CONFIG.MAX_PER_DAY),
    maxParts: integerOption(raw[CONFIG.MAX_PARTS], CONFIG.MAX_PARTS),
    accents,
    issues,
  };
}

/** The credentials as one value (for the refusal mark and change detection). */
export const credentialsOf = (config) => config.apiKey;
