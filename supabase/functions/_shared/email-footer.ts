// The one commercial footer for marketing and sequence emails: legal name,
// postal address, phone and a visible unsubscribe link. Pure, no network.
// Senders keep their own List-Unsubscribe headers.

export const FOOTER_LEGAL_NAME = "White Rabbit Entertainment Productions LLC, DBA White Rabbit LA";
export const FOOTER_ADDRESS = "7393 W Manchester Ave #209, Los Angeles, CA 90045";
export const FOOTER_PHONE = "(424) 394-1850";
export const FOOTER_WEBSITE_LABEL = "www.whiterabbitla.com";
export const FOOTER_WEBSITE_URL = "https://www.whiterabbitla.com";
export const FOOTER_AD_LINE = "You are receiving this because of your work in events. This is a promotional message from White Rabbit LA.";

export type FooterOpts = {
  email: string;
  /** dark: table rows for the dark green template. plain: the .legal block of the plain template. */
  variant: "dark" | "plain";
  /** Adds the promotional disclosure line (cold and invitation emails). */
  adLine?: boolean;
  /** Replaces the default disclosure wording. Used only when adLine is true. */
  adText?: string;
  /** Dark only: wrap the rows in their own table, for HTML that has no template table to sit in. */
  standalone?: boolean;
};

export function unsubscribeUrl(email: string): string {
  return `https://whiterabbitla.com/unsubscribe?email=${encodeURIComponent(String(email ?? "").trim())}`;
}

export function commercialFooterHtml(opts: FooterOpts): string {
  const unsub = unsubscribeUrl(opts.email);
  const adLine = opts.adText || FOOTER_AD_LINE;
  if (opts.variant === "plain") {
    return `<div class="legal" style="margin-top:28px;padding-top:16px;border-top:1px solid #eee;font-size:11px;line-height:1.5;color:#888;">
${FOOTER_LEGAL_NAME}<br>
${FOOTER_ADDRESS}<br>
${FOOTER_PHONE}<br>
<a href="${FOOTER_WEBSITE_URL}" style="color:#888;text-decoration:underline;">${FOOTER_WEBSITE_LABEL}</a><br>
<a href="${unsub}" style="color:#888;text-decoration:underline;">Unsubscribe</a>${opts.adLine ? `<br>\n${adLine}` : ""}
</div>`;
  }
  const rows = `<tr><td style="padding: 0 40px;" class="padding-mobile">
<hr style="border:none; border-top:1px solid rgba(201,163,168,0.15); margin:0 0 24px;" />
</td></tr>
<tr><td style="padding: 0 40px 32px; text-align:center;" class="padding-mobile">
<p style="margin:0; font-family:Georgia,serif; font-size:12px; line-height:1.7; color:rgba(245,240,232,0.4);">
${FOOTER_LEGAL_NAME}<br/>
${FOOTER_ADDRESS}<br/>
<a href="tel:+14243941850" style="color:rgba(245,240,232,0.4); text-decoration:none;">${FOOTER_PHONE}</a><br/>
<a href="${FOOTER_WEBSITE_URL}" style="color:rgba(245,240,232,0.55); text-decoration:underline;">${FOOTER_WEBSITE_LABEL}</a><br/>
<a href="${unsub}" style="color:rgba(245,240,232,0.55); text-decoration:underline;">Unsubscribe</a>
</p>${opts.adLine ? `
<p style="margin:12px 0 0; font-family:Georgia,serif; font-size:11px; line-height:1.6; color:rgba(245,240,232,0.35);">${adLine}</p>` : ""}
</td></tr>`;
  if (!opts.standalone) return rows;
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color:#223D34;">
${rows}
</table>`;
}

export function commercialFooterText(opts: { email: string; adLine?: boolean; adText?: string }): string {
  return [
    FOOTER_LEGAL_NAME,
    FOOTER_ADDRESS,
    FOOTER_PHONE,
    FOOTER_WEBSITE_URL,
    `Unsubscribe: ${unsubscribeUrl(opts.email)}`,
    ...(opts.adLine ? [opts.adText || FOOTER_AD_LINE] : []),
  ].join("\n");
}

/**
 * Newsletter HTML is written by hand per campaign. When it does not already
 * carry the legal name, the footer goes in before </body> (or at the end).
 */
export function ensureCommercialFooter(html: string, email: string): string {
  const source = String(html ?? "");
  if (source.includes("Entertainment Productions")) return source;
  const variant = /#223D34|#335747/i.test(source) ? "dark" : "plain";
  const footer = commercialFooterHtml({ email, variant, standalone: true });
  const at = source.toLowerCase().lastIndexOf("</body>");
  return at === -1 ? source + footer : source.slice(0, at) + footer + source.slice(at);
}
