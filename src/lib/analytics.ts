/**
 * Conversion events for the ad pixels loaded in src/app/layout.tsx (production only).
 * Call these only after the server has accepted the enquiry, so a failed or rejected submission never counts.
 */

type Oaiq = (command: string, ...args: unknown[]) => void;

/** A form was submitted successfully: a lead in ChatGPT Ads Manager (OpenAI pixel event "lead_created"). */
export function trackLead() {
  // The pixel's setup script defines window.oaiq and queues calls until its SDK has loaded. It is absent in local
  // development (and if a blocker stops it), so this is then a no-op.
  (window as unknown as { oaiq?: Oaiq }).oaiq?.("measure", "lead_created", { type: "customer_action" });
}
