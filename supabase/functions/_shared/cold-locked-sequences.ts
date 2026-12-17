// Locked cold outreach copy, approved by Scott on Dec 16, 2026 (LWRC-69).
// Pure module: no Deno, no network, so the site tests can load it.
//
// Eight buckets, three emails each (the old sequences had four or five).
// Every email ends with the locked sign-off "Best," / "-Scott".
// {{upcoming_quarter}} is left in place here and filled in by
// renderSeasonPlaceholders in cold-drip, the same as before.
//
// Merge fields:
//   {{first}}    the contact's first name (cold-drip passes "there" when blank)
//   {{company}}  the contact's company. When the company is blank, a subject
//                like "An idea for {{company}}'s next ..." reads
//                "An idea for your next ...", and "{{company}}" in the body
//                reads "your company", so no email shows an empty name.
//
// The booking link "[Grab a time here.]" is written as the token GRAB_LINK and
// turned into a tracked link by cold-drip.

export const LOCKED_COLD_BUCKETS = [
  "corporate_planner",
  "spirits",
  "talent",
  "nonprofit",
  "pr_agency",
  "wedding_planner",
  "country_club",
  "restaurant",
] as const;

export type LockedColdBucket = (typeof LOCKED_COLD_BUCKETS)[number];

/** Three emails per locked bucket: steps 0, 1 and 2. */
export const LOCKED_COLD_STEPS = 3;

export const GRAB_LINK = "{{grab_link}}";

/** Cold outreach sender only. Replies go to Scott's main inbox. */
export const COLD_FROM = "Scott Syme <scott@hello.whiterabbitla.com>";
export const COLD_REPLY_TO = "scott.syme@whiterabbitla.com";

export type LockedColdEmail = { subject: string; preheader: string; paragraphs: string[] };

export function isLockedColdBucket(category: string): category is LockedColdBucket {
  return (LOCKED_COLD_BUCKETS as readonly string[]).includes(category);
}

export const LOCKED_COLD_SEQUENCES: Record<LockedColdBucket, LockedColdEmail[]> = {
  corporate_planner: [
    {
      subject: "An idea for {{company}}'s next client evening",
      preheader: "At Morgan Stanley, word traveled fast.",
      paragraphs: [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading through the cocktail hour, right in your guests' hands. No stage, no AV, nothing for your team to manage. Some clients add a 30 to 45 minute show after dinner to close the night.",
        "At a Morgan Stanley event, they gave me a small station. Word traveled fast that a magician was in the room, and it turned into the unexpected hit of the night. Rolls-Royce and Netflix have trusted me with their rooms too.",
        `If you have an evening in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "A small evening for Rolls-Royce",
      preheader: "Thirty clients, one room, and a host who looked brilliant.",
      paragraphs: [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        `Would a quick call make sense for something on your calendar? [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "Closing the loop, {{first}}",
      preheader: "One last note, and the door stays open.",
      paragraphs: [
        "Hi {{first}},",
        "I'll keep this short. If a client evening ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        `Whenever the timing is right, my calendar is here. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
  ],
  spirits: [
    {
      subject: "An idea for {{company}}'s next tasting",
      preheader: "Magic built around the bottle.",
      paragraphs: [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading at product lunches and tastings, right in your guests' hands.",
        "For a spirits brand, I build the magic around your bottle. Guests don't just taste it, they tell the story of what happened with it. Taittinger, Cazcanes Tequila and Hard Cut Vodka have all brought me in for their tastings. Hard Cut's founder, Dolph Lundgren, loved the magic.",
        `If you have a tasting in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "A small evening for Rolls-Royce",
      preheader: "Thirty clients, one room, and a host who looked brilliant.",
      paragraphs: [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. For a brand, that is the whole point: guests leave talking about you.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        `Would a quick call make sense for something on your calendar? [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "Closing the loop, {{first}}",
      preheader: "One last note, and the door stays open.",
      paragraphs: [
        "Hi {{first}},",
        "I'll keep this short. If a tasting or product lunch ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic in the room while guests taste, a short show to close, or both. I handle the details so you don't have to.",
        `Whenever the timing is right, my calendar is here. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
  ],
  talent: [
    {
      subject: "An idea for {{company}}'s next private event",
      preheader: "From Netflix wrap parties to consulting on set.",
      paragraphs: [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading for wrap parties, premieres and private industry nights, right in your guests' hands. No stage, no AV, nothing for your team to manage.",
        "Entertainment rooms have seen everything, so it takes something real to actually wake a room up. I have performed at holiday and wrap parties for Netflix, worked one-on-one with Olivia Rodrigo as a magic consultant on her Disney Channel series, and performed at Soho House.",
        `If you have a celebration or client night in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "A small evening for Rolls-Royce",
      preheader: "Thirty clients, one room, and a host who looked brilliant.",
      paragraphs: [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        `Would a quick call make sense for something on your calendar? [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "Closing the loop, {{first}}",
      preheader: "One last note, and the door stays open.",
      paragraphs: [
        "Hi {{first}},",
        "I'll keep this short. If a private event or wrap party ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        `Whenever the timing is right, my calendar is here. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
  ],
  nonprofit: [
    {
      subject: "An idea for {{company}}'s next donor evening",
      preheader: "Keeping the room energized through cocktail hour.",
      paragraphs: [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading during cocktail hour at donor dinners and galas, right in your guests' hands. No stage, no AV, nothing for your team to manage. Some hosts add a 30 to 45 minute show after dinner too.",
        "The best fundraisers have a room that feels alive before anyone even sits down. At a Morgan Stanley event, they gave me a small station and word traveled fast that a magician was in the room. Rolls-Royce, Netflix and Soho House have trusted me with their rooms too.",
        `If you have a gala or donor evening in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "A small evening for Rolls-Royce",
      preheader: "Thirty clients, one room, and a host who looked brilliant.",
      paragraphs: [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        `Would a quick call make sense for something on your calendar? [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "Closing the loop, {{first}}",
      preheader: "One last note, and the door stays open.",
      paragraphs: [
        "Hi {{first}},",
        "I'll keep this short. If a gala or donor evening ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        `Whenever the timing is right, my calendar is here. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
  ],
  pr_agency: [
    {
      subject: "An idea for {{company}}'s next launch or VIP night",
      preheader: "Something guests actually talk about after the press night.",
      paragraphs: [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading at brand launches, press previews and VIP receptions, right in your guests' hands. No stage, no AV, nothing for your production team to manage.",
        "Press and VIP rooms have seen every usual cocktail hour format. I weave the magic into the room and around your client's brand so guests are pulling friends over to watch instead of checking their phones. Rolls-Royce, Taittinger, Netflix and Soho House have all trusted me with their rooms.",
        `If you have a client launch or reception in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "A small evening for Rolls-Royce",
      preheader: "Thirty clients, one room, and a host who looked brilliant.",
      paragraphs: [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        `Would a quick call make sense for something on your calendar? [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "Closing the loop, {{first}}",
      preheader: "One last note, and the door stays open.",
      paragraphs: [
        "Hi {{first}},",
        "I'll keep this short. If a client launch or VIP reception ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        `Whenever the timing is right, my calendar is here. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
  ],
  wedding_planner: [
    {
      subject: "An idea for your {{upcoming_quarter}} wedding cocktail hours",
      preheader: "Turning the cocktail hour wait into the moment guests talk about.",
      paragraphs: [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading during wedding cocktail hours and welcome dinners, right in your guests' hands. No stage, no AV, nothing for your team to manage while the couple is taking photos.",
        "It is the easiest way to bring two families together and turn cocktail hour into something guests remember all weekend. Rolls-Royce, Taittinger and Soho House have trusted me with their rooms, and the goal is always the same: your clients and guests give you the credit.",
        `If you have a couple in {{upcoming_quarter}} looking for something unexpected and upscale, I would love fifteen minutes to connect. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "A small evening for Rolls-Royce",
      preheader: "Thirty clients, one room, and a host who looked brilliant.",
      paragraphs: [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        `Would a quick call make sense for something on your calendar? [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "Closing the loop, {{first}}",
      preheader: "One last note, and the door stays open.",
      paragraphs: [
        "Hi {{first}},",
        "I'll keep this short. If a wedding cocktail hour or welcome dinner ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        `Whenever the timing is right, my calendar is here. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
  ],
  country_club: [
    {
      subject: "An idea for {{company}}'s next member evening",
      preheader: "Close-up magic built for private club rooms.",
      paragraphs: [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading for private club cocktail receptions, wine dinners and member-guest nights, right in your members' hands. No stage, no AV, nothing for your banquet team to manage. Some clubs add a 30 to 45 minute show after dinner too.",
        "Private club rooms have high standards, and the best nights feel effortless for the staff while members talk about them all week. Soho House, Rolls-Royce and Taittinger have all trusted me with their rooms.",
        `If you have a member event in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "A small evening for Rolls-Royce",
      preheader: "Thirty clients, one room, and a host who looked brilliant.",
      paragraphs: [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        `Would a quick call make sense for something on your calendar? [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "Closing the loop, {{first}}",
      preheader: "One last note, and the door stays open.",
      paragraphs: [
        "Hi {{first}},",
        "I'll keep this short. If a member evening or wine dinner ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        `Whenever the timing is right, my calendar is here. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
  ],
  restaurant: [
    {
      subject: "An idea for {{company}}'s dining room",
      preheader: "Table-side magic that keeps guests ordering another round.",
      paragraphs: [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading table-side in dining rooms, lounges and private dining events, right in your guests' hands. No stage, no AV, nothing that gets in the way of service.",
        "I was the resident magician at Arden for a year and a half, and I have also performed at Soho House and at tastings for Taittinger and Cazcanes Tequila. When it is done right, guests linger longer, order another round, and bring friends back the next week to show them.",
        `If you are looking for something fresh for a weekly night or private dining in {{upcoming_quarter}}, I would love fifteen minutes to hear about your room. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "A small evening for Rolls-Royce",
      preheader: "Thirty clients, one room, and a host who looked brilliant.",
      paragraphs: [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        `Would a quick call make sense for something on your calendar? [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
    {
      subject: "Closing the loop, {{first}}",
      preheader: "One last note, and the door stays open.",
      paragraphs: [
        "Hi {{first}},",
        "I'll keep this short. If a weekly night or private dining event ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Table-side magic during service, a short private dining show, or both. I handle the details so you don't have to.",
        `Whenever the timing is right, my calendar is here. [${GRAB_LINK}]`,
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott",
      ],
    },
  ],
};

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Fill {{first}} and {{company}} with fail-safe fallbacks. */
export function fillColdMergeFields(text: string, firstName: string, company: string | null | undefined): string {
  const first = (firstName || "").trim() || "there";
  const co = (company || "").trim();
  let out = text;
  if (co) {
    out = out.split("{{company}}").join(co);
  } else {
    out = out.split("{{company}}'s").join("your").split("{{company}}").join("your company");
  }
  return out.split("{{first}}").join(first);
}

/**
 * The locked email for a bucket and step (0, 1, 2), with merge fields filled.
 * Returns null for any other bucket or step, so the caller can skip rather
 * than send an empty or wrong email.
 * grabLinkHtml is the finished anchor for "Grab a time here." (already safe HTML).
 * style "plain" is the Email 1 personal layout; "dark" is the later-step layout.
 */
export function renderLockedColdEmail(
  category: string,
  step: number,
  firstName: string,
  company: string | null | undefined,
  grabLinkHtml: string,
  style: "plain" | "dark",
): { subject: string; preheader: string; innerHtml: string } | null {
  if (!isLockedColdBucket(category)) return null;
  const seq = LOCKED_COLD_SEQUENCES[category];
  if (!Number.isInteger(step) || step < 0 || step >= seq.length) return null;
  const t = seq[step];
  const fill = (s: string) => fillColdMergeFields(s, firstName, company);
  const html = t.paragraphs.map((p) => {
    const parts = fill(p).split(GRAB_LINK);
    const inner = parts.map(escapeHtml).join(grabLinkHtml).replace(/\n/g, "<br>");
    if (p === "Best,\n-Scott") {
      return style === "plain"
        ? `<p class="sig">${inner}</p>`
        : `<p style="margin:0; font-family:Georgia,serif; font-size:15px; line-height:1.8; color:rgba(245,240,232,0.75);">${inner}</p>`;
    }
    return style === "plain" ? `<p>${inner}</p>` : `<p style="margin:0 0 18px;">${inner}</p>`;
  });
  const innerHtml = style === "plain"
    ? html.join("\n")
    : `<tr><td style="padding: 0 40px 28px; font-family:Georgia,serif; font-size:15px; line-height:1.8; color:rgba(245,240,232,0.75);" class="padding-mobile">
${html.join("\n")}
</td></tr>`;
  return { subject: fill(t.subject), preheader: fill(t.preheader), innerHtml };
}
