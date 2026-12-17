// Engagement rules for newsletter_contacts, used by email-webhook. Pure: no
// Deno or network imports, so the site tests can load this file.

/** True when the clicked link is an unsubscribe link (any casing). */
export function isUnsubscribeLink(link: unknown): boolean {
  return typeof link === "string" && /\/unsubscribe/i.test(link);
}

/**
 * What a click by a newsletter contact does. An unsubscribe click is not
 * interest: it is not logged, does not mark the contact hot and sends no Hot
 * Lead alert. Every other click does all three.
 */
export function newsletterClickDecision(link: unknown): { unsubscribe: boolean; log: boolean; markHot: boolean; alert: boolean } {
  const unsubscribe = isUnsubscribeLink(link);
  return { unsubscribe, log: !unsubscribe, markHot: !unsubscribe, alert: !unsubscribe };
}

/**
 * The status to write after an open, or null to leave it alone. One open
 * changes nothing; two or more move "new" to "warm". Opens never make a
 * contact "hot" and never downgrade "warm" or "hot".
 */
export function statusAfterNewsletterOpen(current: string | null | undefined, totalOpens: number): "warm" | null {
  return current === "new" && totalOpens >= 2 ? "warm" : null;
}
