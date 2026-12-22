/**
 * Ad attribution for leads: where a visitor came from (UTM tags, ad click ids, landing page, referrer).
 *
 * captureAttribution() runs once on every page load (SiteChrome). When the URL carries campaign tags, e.g. a
 * ChatGPT ad linking to /lets-tweak?utm_source=chatgpt&utm_medium=cpc&utm_campaign=…, they are saved in this
 * browser for 30 days. The enquiry forms send getAttribution() with the lead, so the lead email shows the campaign
 * even if the visitor browses around or comes back days later before filling in a form.
 *
 * The most recent campaign wins (a later ad click replaces an earlier one); visits without tags keep what's saved.
 * Shared with /api/contact, which accepts only ATTRIBUTION_KEYS and clips every value.
 */

const STORAGE_KEY = "mt_attribution";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Standard UTM tags, as sent in the URL. */
export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id"] as const;
/** Ad-network click ids, so a lead can be matched to the exact click (OpenAI, Google, Microsoft, Meta, LinkedIn). */
export const CLICK_ID_KEYS = ["oai_clid", "oaiclid", "gclid", "gbraid", "wbraid", "msclkid", "fbclid", "li_fat_id"] as const;
/** Everything a lead may carry; anything else is dropped by the server. */
export const ATTRIBUTION_KEYS = [...UTM_KEYS, ...CLICK_ID_KEYS, "landing_page", "referrer", "captured_at"] as const;

export type Attribution = Partial<Record<(typeof ATTRIBUTION_KEYS)[number], string>>;

/** Reads the current URL; saves it when it carries any campaign tag or click id. Safe to call on every load. */
export function captureAttribution() {
  try {
    const params = new URLSearchParams(window.location.search);
    const found: Attribution = {};
    for (const key of [...UTM_KEYS, ...CLICK_ID_KEYS]) {
      const value = params.get(key)?.trim();
      if (value) found[key] = value.slice(0, 300);
    }
    if (!Object.keys(found).length) return;
    found.landing_page = (window.location.pathname + window.location.search).slice(0, 500);
    // Only another site counts as a referrer (moving between our own pages says nothing about the source).
    if (document.referrer && new URL(document.referrer).origin !== window.location.origin) {
      found.referrer = document.referrer.slice(0, 500);
    }
    found.captured_at = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(found));
  } catch {
    // Storage blocked (private mode, strict settings): the lead simply arrives without attribution.
  }
}

/** The saved campaign details, or undefined when there are none (or they are older than 30 days). */
export function getAttribution(): Attribution | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Attribution | null;
    if (!saved?.captured_at || Date.now() - Date.parse(saved.captured_at) > MAX_AGE_MS) return undefined;
    return saved;
  } catch {
    return undefined;
  }
}
