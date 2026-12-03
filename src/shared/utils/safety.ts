/**
 * Chat safety screening, shared by the API (enforcement) and apps (wording).
 *
 * Two outcomes:
 *  - `blocked`: abusive language. The message is refused and the sender asked to rephrase.
 *  - `flag`: patterns common in marketplace scams (asking for OTP/PIN/BVN, payment before
 *    inspection, crypto/gift-card payment, links to other sites). The message is still
 *    delivered — legitimate users sometimes write these words — but the recipient sees a
 *    warning, and repeat offenders are reported to moderators automatically.
 */

export interface MessageScreenResult {
  blocked?: string;
  flag?: string;
}

// Kept short and unambiguous on purpose: false positives in a chat are worse than misses.
const ABUSIVE = [
  'fuck',
  'fucking',
  'fucker',
  'motherfucker',
  'shit',
  'bullshit',
  'bitch',
  'bastard',
  'asshole',
  'cunt',
  'dickhead',
  'whore',
  'ashawo',
];

const ABUSIVE_RE = new RegExp(`\\b(${ABUSIVE.join('|')})\\b`, 'i');

const SECRETS_RE =
  /\b(otp|bvn|cvv|cvc|atm\s*pin|card\s*pin|pin\s*code|your\s*pin|one[-\s]?time\s*(pass(word)?|code)|verification\s*code|token\s*code|card\s*number|card\s*details|password)\b/i;

const ADVANCE_PAYMENT_RE =
  /\b(pay(ment)?\s*(first|upfront|up\s*front|before\s*(delivery|inspection|i\s*send|you\s*see))|advance\s*payment|part\s*payment\s*first|deposit\s*(first|before)|send\s*(the\s*)?(money|payment|transfer)\s*(first|before)|transfer\s*first|commitment\s*fee|delivery\s*fee\s*first|waybill\s*fee)\b/i;

const UNTRACEABLE_PAYMENT_RE = /\b(gift\s*card|itunes\s*card|steam\s*card|bitcoin|btc|usdt|crypto(currency)?|western\s*union|moneygram)\b/i;

const URL_RE = /\b((?:https?:\/\/|www\.)[^\s<>"']+|[a-z0-9-]+\.(?:com|net|org|xyz|top|info|link|site|shop|online|live|click|ng|co|io|me|ly)(?:\/[^\s<>"']*)?)/gi;

/** Hosts that are fine to share in chat. */
const TRUSTED_HOSTS = ['suk.com.ng', 'wa.me', 'whatsapp.com', 'maps.google.com', 'maps.app.goo.gl'];

/** Host part of a link found in text (no URL global: this package runs without DOM/Node types). */
function hostOf(raw: string): string | null {
  const m = /^(?:https?:\/\/)?([^/?#:\s]+)/i.exec(raw);
  return m ? m[1].toLowerCase().replace(/^www\./, '') : null;
}

const isTrusted = (host: string) => TRUSTED_HOSTS.some((t) => host === t || host.endsWith(`.${t}`));

export const FLAG_REASONS = {
  secrets: 'Asks for an OTP, PIN, BVN, password or card details. SUK and genuine sellers never need these.',
  advancePayment: 'Asks for payment before you inspect the item. Only pay after you have seen it in person.',
  untraceable: 'Mentions gift cards, crypto or money-transfer services, which scammers prefer because payments can’t be reversed.',
  link: 'Contains a link to another website. Don’t enter passwords or payment details on sites you don’t know.',
} as const;

export function screenMessage(text: string | null | undefined): MessageScreenResult {
  if (!text) return {};
  // Undo common obfuscation like "f.u.c.k" or "O T P" before matching.
  const squashed = text.replace(/(\b\w)[\s.*_-](?=\w\b)/g, '$1');
  if (ABUSIVE_RE.test(text) || ABUSIVE_RE.test(squashed)) {
    return { blocked: 'Please keep messages respectful. Your message wasn’t sent because it contains abusive language.' };
  }
  if (SECRETS_RE.test(text) || SECRETS_RE.test(squashed)) return { flag: FLAG_REASONS.secrets };
  if (ADVANCE_PAYMENT_RE.test(text)) return { flag: FLAG_REASONS.advancePayment };
  if (UNTRACEABLE_PAYMENT_RE.test(text)) return { flag: FLAG_REASONS.untraceable };
  for (const m of text.matchAll(URL_RE)) {
    const host = hostOf(m[0]);
    if (host && !isTrusted(host)) return { flag: FLAG_REASONS.link };
  }
  return {};
}

/** Lower-cased, punctuation-free title used to spot the same listing posted twice. */
export function normalizeListingTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
