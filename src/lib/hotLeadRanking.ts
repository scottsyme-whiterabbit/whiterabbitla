import { isUnsubscribeLink } from "../../supabase/functions/_shared/engagement-rules";

export const SCANNER_CLICK_COUNT = 3;
export const SCANNER_WINDOW_MS = 5_000;

export interface HotLeadContact {
  id: string;
  subscribed: boolean | null;
  engagement_status: string | null;
  has_bounced?: boolean;
}

export interface HotLeadClick {
  contact_id: string;
  clicked_at: string;
  link_slug?: string | null;
}

export interface HotLeadOpen {
  contact_id: string;
  opened_at: string;
}

export type HotLeadFlag = "Bounced" | "Unsubscribed" | "Likely scanner";

export interface HotLeadRank {
  rawClicks: number;
  realClicks: number;
  opens: number;
  lastActivity: string | null;
  likelyScanner: boolean;
  eligible: boolean;
  flags: HotLeadFlag[];
}

export type RankedHotLead<T extends HotLeadContact> = T & { hotLead: HotLeadRank };

function validTime(value: string): number | null {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function isUnsubscribeClick(click: HotLeadClick): boolean {
  const slug = click.link_slug || "";
  // Webhook slugs normally lose their leading slash; restore it so the same
  // unsubscribe rule also catches those stored values.
  return isUnsubscribeLink(slug) || isUnsubscribeLink(`/${slug}`);
}

function clickScore(clicks: HotLeadClick[]): Pick<HotLeadRank, "rawClicks" | "realClicks" | "likelyScanner"> {
  const candidates = clicks.filter(click => !isUnsubscribeClick(click));
  const timed = candidates
    .map((click, index) => ({ index, time: validTime(click.clicked_at) }))
    .filter((click): click is { index: number; time: number } => click.time !== null)
    .sort((a, b) => a.time - b.time || a.index - b.index);
  const untimed = candidates.length - timed.length;

  // Mark every click participating in a dense window, then collapse each
  // contiguous burst to one real click. Clicks outside any burst stay intact.
  const burstMembers = new Set<number>();
  let start = 0;
  for (let end = 0; end < timed.length; end++) {
    while (timed[end].time - timed[start].time > SCANNER_WINDOW_MS) start++;
    if (end - start + 1 >= SCANNER_CLICK_COUNT) {
      for (let i = start; i <= end; i++) burstMembers.add(i);
    }
  }

  let bursts = 0;
  let outsideBursts = 0;
  for (let i = 0; i < timed.length; i++) {
    if (!burstMembers.has(i)) outsideBursts++;
    else if (!burstMembers.has(i - 1) || timed[i].time - timed[i - 1].time > SCANNER_WINDOW_MS) bursts++;
  }

  return {
    rawClicks: clicks.length,
    realClicks: outsideBursts + bursts + untimed,
    likelyScanner: bursts > 0,
  };
}

function latestActivity(clicks: HotLeadClick[], opens: HotLeadOpen[]): string | null {
  let latest: string | null = null;
  let latestTime = -Infinity;
  for (const value of [...clicks.map(c => c.clicked_at), ...opens.map(o => o.opened_at)]) {
    const time = validTime(value);
    if (time !== null && time > latestTime) {
      latest = value;
      latestTime = time;
    }
  }
  return latest;
}

function activityTime(value: string | null): number {
  return value ? validTime(value) ?? 0 : 0;
}

/** Humans first, then likely scanners, then bounced/unsubscribed contacts. */
function rankGroup(rank: HotLeadRank): number {
  if (!rank.eligible) return 2;
  return rank.likelyScanner ? 1 : 0;
}

export function rankHotLeads<T extends HotLeadContact>(
  contacts: readonly T[],
  clicks: readonly HotLeadClick[],
  opens: readonly HotLeadOpen[],
): RankedHotLead<T>[] {
  const clicksByContact = new Map<string, HotLeadClick[]>();
  const opensByContact = new Map<string, HotLeadOpen[]>();
  for (const click of clicks) {
    const rows = clicksByContact.get(click.contact_id) || [];
    rows.push(click);
    clicksByContact.set(click.contact_id, rows);
  }
  for (const open of opens) {
    const rows = opensByContact.get(open.contact_id) || [];
    rows.push(open);
    opensByContact.set(open.contact_id, rows);
  }

  return contacts.map(contact => {
    const contactClicks = clicksByContact.get(contact.id) || [];
    const contactOpens = opensByContact.get(contact.id) || [];
    const bounced = contact.has_bounced === true || contact.engagement_status === "bounced";
    const eligible = contact.subscribed === true && !bounced;
    const score = clickScore(contactClicks);
    const flags: HotLeadFlag[] = [];
    if (bounced) flags.push("Bounced");
    if (contact.subscribed !== true) flags.push("Unsubscribed");
    if (score.likelyScanner) flags.push("Likely scanner");

    return {
      ...contact,
      hotLead: {
        ...score,
        opens: contactOpens.length,
        lastActivity: latestActivity(contactClicks, contactOpens),
        eligible,
        flags,
      },
    };
  }).sort((a, b) =>
    rankGroup(a.hotLead) - rankGroup(b.hotLead) ||
    b.hotLead.realClicks - a.hotLead.realClicks ||
    b.hotLead.opens - a.hotLead.opens ||
    activityTime(b.hotLead.lastActivity) - activityTime(a.hotLead.lastActivity) ||
    a.id.localeCompare(b.id)
  );
}
