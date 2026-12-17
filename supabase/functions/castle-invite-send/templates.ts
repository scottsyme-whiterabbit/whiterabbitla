// Castle invitation copy, one template per tier. Pure (no network, no Deno), so
// the wording can be tested. Rules for this copy: no season words, no prices,
// no em dashes.

export const TIER_ORDER = ["newsletter", "paused", "active", "completed"] as const;
export type Tier = typeof TIER_ORDER[number];

export function buildTemplate(tier: Tier, firstName: string): { subject: string; preheader: string; paragraphs: string[] } {
  const castleNight = [
    `You arrive. I meet you at the door, tour you through The Magic Castle, including the bars, the Parlour of Prestidigitation and the Palace. Then I'll perform a highlight version of my show for you in the Museum Theater (small, intimate, close-up at conversation distance). We'll catch other shows around the Castle for a few hours and connect along the way.`,
  ];
  const accessTerms = `You and up to five guests come on my pass. No door fee, no required dinner reservation, no pressure to spend a dollar inside. The Castle is members-only, so this is the cleanest way to get in.`;

  if (tier === "newsletter") {
    return {
      subject: `${firstName}, the Castle on me?`,
      preheader: `A real evening with me at the Magic Castle.`,
      paragraphs: [
        `${firstName},`,
        `Wanted to extend you a real invitation. A few nights a month I host guests at the Magic Castle in Hollywood, usually planners, agents, PR folks, fundraisers, people who work in the same world you do. Yes, this is partly business; if we hit it off and an event comes up, I'd hope to be on your shortlist. But the night itself has zero strings. The point is a real evening together, some magic, and meeting other people doing interesting work in the city.`,
        accessTerms,
        `Here's the night:`,
        ...castleNight,
        `If a Castle night sounds like a fit, send me two or three weekday evenings that work for you in the coming weeks and I'll lock one of them in.`,
      ],
    };
  }
  if (tier === "paused") {
    return {
      subject: `${firstName}, better way to talk than email`,
      preheader: `The Castle on me, in the coming weeks.`,
      paragraphs: [
        `${firstName},`,
        `You clicked through to my booking page at some point and we never connected, which is on me, not you. Inbox traffic happens.`,
        `Different approach: a few nights a month I host event professionals (planners, agents, PR folks, fundraisers) at the Magic Castle in Hollywood. Yes, this is partly business; you already know I'd love to work with you on an event. But the night itself has zero strings, and it's a much better way to see if there's a real fit than another email exchange.`,
        accessTerms,
        `Here's the night:`,
        ...castleNight,
        `Send me two or three weekday evenings that work for you in the coming weeks and I'll lock one of them in.`,
      ],
    };
  }
  if (tier === "active") {
    return {
      subject: `${firstName}, skip the rest of my emails?`,
      preheader: `The Castle on me instead.`,
      paragraphs: [
        `${firstName},`,
        `Quick one. You're a few emails into one of my sequences and I'd rather not let it just play out.`,
        `A few nights a month I host event professionals (planners, agents, PR folks, fundraisers) at the Magic Castle in Hollywood. Yes, this is partly business; if there's a fit, I'd love to work on an event with you. But the night itself has zero strings, and it skips past every other email I was going to send.`,
        accessTerms,
        `Here's the night:`,
        ...castleNight,
        `Send me two or three weekday evenings that work for you in the coming weeks and I'll lock one of them in.`,
      ],
    };
  }
  // completed
  return {
    subject: `${firstName}, different ask`,
    preheader: `The Castle on me, in the coming weeks.`,
    paragraphs: [
      `${firstName},`,
      `You've seen a few notes from me over the past months. Quiet from your side, which is fine. Most of mine fall into the same category in other people's inboxes.`,
      `One different ask before I file this away. A few nights a month I host event professionals (planners, agents, PR folks, fundraisers) at the Magic Castle in Hollywood. Yes, this is partly business; I'd love to find the right event to work on with you. But the night itself has zero strings, and it'll tell you more in three hours than three more emails ever will.`,
      accessTerms,
      `Here's the night:`,
      ...castleNight,
      `Send me two or three weekday evenings that work for you in the coming weeks and I'll lock one of them in.`,
    ],
  };
}
