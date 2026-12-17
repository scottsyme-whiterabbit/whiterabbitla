import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import {
  COLD_FROM,
  COLD_REPLY_TO,
  GRAB_LINK,
  LOCKED_COLD_BUCKETS,
  LOCKED_COLD_SEQUENCES,
  LOCKED_COLD_STEPS,
  fillColdMergeFields,
  renderLockedColdEmail,
} from "../../supabase/functions/_shared/cold-locked-sequences";
import { renderSeasonPlaceholders } from "../../supabase/functions/_shared/season";
import * as flags from "../../supabase/functions/_shared/feature-flags";

const read = (p: string) => readFileSync(p, "utf8");
const cold = () => read("supabase/functions/cold-drip/index.ts");

const decode = (s: string) =>
  s.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

// The locked copy, copied word for word from Scott's approved files on Dec 16, 2026.
const LOCKED: Record<string, { subject: string; preheader: string; paragraphs: string[] }[]> = {
  "corporate_planner": [
    {
      "subject": "An idea for {{company}}'s next client evening",
      "paragraphs": [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading through the cocktail hour, right in your guests' hands. No stage, no AV, nothing for your team to manage. Some clients add a 30 to 45 minute show after dinner to close the night.",
        "At a Morgan Stanley event, they gave me a small station. Word traveled fast that a magician was in the room, and it turned into the unexpected hit of the night. Rolls-Royce and Netflix have trusted me with their rooms too.",
        "If you have an evening in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "At Morgan Stanley, word traveled fast."
    },
    {
      "subject": "A small evening for Rolls-Royce",
      "paragraphs": [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        "Would a quick call make sense for something on your calendar? [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Thirty clients, one room, and a host who looked brilliant."
    },
    {
      "subject": "Closing the loop, {{first}}",
      "paragraphs": [
        "Hi {{first}},",
        "I'll keep this short. If a client evening ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        "Whenever the timing is right, my calendar is here. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "One last note, and the door stays open."
    }
  ],
  "spirits": [
    {
      "subject": "An idea for {{company}}'s next tasting",
      "paragraphs": [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading at product lunches and tastings, right in your guests' hands.",
        "For a spirits brand, I build the magic around your bottle. Guests don't just taste it, they tell the story of what happened with it. Taittinger, Cazcanes Tequila and Hard Cut Vodka have all brought me in for their tastings. Hard Cut's founder, Dolph Lundgren, loved the magic.",
        "If you have a tasting in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Magic built around the bottle."
    },
    {
      "subject": "A small evening for Rolls-Royce",
      "paragraphs": [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. For a brand, that is the whole point: guests leave talking about you.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        "Would a quick call make sense for something on your calendar? [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Thirty clients, one room, and a host who looked brilliant."
    },
    {
      "subject": "Closing the loop, {{first}}",
      "paragraphs": [
        "Hi {{first}},",
        "I'll keep this short. If a tasting or product lunch ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic in the room while guests taste, a short show to close, or both. I handle the details so you don't have to.",
        "Whenever the timing is right, my calendar is here. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "One last note, and the door stays open."
    }
  ],
  "talent": [
    {
      "subject": "An idea for {{company}}'s next private event",
      "paragraphs": [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading for wrap parties, premieres and private industry nights, right in your guests' hands. No stage, no AV, nothing for your team to manage.",
        "Entertainment rooms have seen everything, so it takes something real to actually wake a room up. I have performed at holiday and wrap parties for Netflix, worked one-on-one with Olivia Rodrigo as a magic consultant on her Disney Channel series, and performed at Soho House.",
        "If you have a celebration or client night in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "From Netflix wrap parties to consulting on set."
    },
    {
      "subject": "A small evening for Rolls-Royce",
      "paragraphs": [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        "Would a quick call make sense for something on your calendar? [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Thirty clients, one room, and a host who looked brilliant."
    },
    {
      "subject": "Closing the loop, {{first}}",
      "paragraphs": [
        "Hi {{first}},",
        "I'll keep this short. If a private event or wrap party ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        "Whenever the timing is right, my calendar is here. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "One last note, and the door stays open."
    }
  ],
  "nonprofit": [
    {
      "subject": "An idea for {{company}}'s next donor evening",
      "paragraphs": [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading during cocktail hour at donor dinners and galas, right in your guests' hands. No stage, no AV, nothing for your team to manage. Some hosts add a 30 to 45 minute show after dinner too.",
        "The best fundraisers have a room that feels alive before anyone even sits down. At a Morgan Stanley event, they gave me a small station and word traveled fast that a magician was in the room. Rolls-Royce, Netflix and Soho House have trusted me with their rooms too.",
        "If you have a gala or donor evening in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Keeping the room energized through cocktail hour."
    },
    {
      "subject": "A small evening for Rolls-Royce",
      "paragraphs": [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        "Would a quick call make sense for something on your calendar? [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Thirty clients, one room, and a host who looked brilliant."
    },
    {
      "subject": "Closing the loop, {{first}}",
      "paragraphs": [
        "Hi {{first}},",
        "I'll keep this short. If a gala or donor evening ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        "Whenever the timing is right, my calendar is here. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "One last note, and the door stays open."
    }
  ],
  "pr_agency": [
    {
      "subject": "An idea for {{company}}'s next launch or VIP night",
      "paragraphs": [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading at brand launches, press previews and VIP receptions, right in your guests' hands. No stage, no AV, nothing for your production team to manage.",
        "Press and VIP rooms have seen every usual cocktail hour format. I weave the magic into the room and around your client's brand so guests are pulling friends over to watch instead of checking their phones. Rolls-Royce, Taittinger, Netflix and Soho House have all trusted me with their rooms.",
        "If you have a client launch or reception in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Something guests actually talk about after the press night."
    },
    {
      "subject": "A small evening for Rolls-Royce",
      "paragraphs": [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        "Would a quick call make sense for something on your calendar? [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Thirty clients, one room, and a host who looked brilliant."
    },
    {
      "subject": "Closing the loop, {{first}}",
      "paragraphs": [
        "Hi {{first}},",
        "I'll keep this short. If a client launch or VIP reception ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        "Whenever the timing is right, my calendar is here. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "One last note, and the door stays open."
    }
  ],
  "wedding_planner": [
    {
      "subject": "An idea for your {{upcoming_quarter}} wedding cocktail hours",
      "paragraphs": [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading during wedding cocktail hours and welcome dinners, right in your guests' hands. No stage, no AV, nothing for your team to manage while the couple is taking photos.",
        "It is the easiest way to bring two families together and turn cocktail hour into something guests remember all weekend. Rolls-Royce, Taittinger and Soho House have trusted me with their rooms, and the goal is always the same: your clients and guests give you the credit.",
        "If you have a couple in {{upcoming_quarter}} looking for something unexpected and upscale, I would love fifteen minutes to connect. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Turning the cocktail hour wait into the moment guests talk about."
    },
    {
      "subject": "A small evening for Rolls-Royce",
      "paragraphs": [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        "Would a quick call make sense for something on your calendar? [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Thirty clients, one room, and a host who looked brilliant."
    },
    {
      "subject": "Closing the loop, {{first}}",
      "paragraphs": [
        "Hi {{first}},",
        "I'll keep this short. If a wedding cocktail hour or welcome dinner ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        "Whenever the timing is right, my calendar is here. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "One last note, and the door stays open."
    }
  ],
  "country_club": [
    {
      "subject": "An idea for {{company}}'s next member evening",
      "paragraphs": [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading for private club cocktail receptions, wine dinners and member-guest nights, right in your members' hands. No stage, no AV, nothing for your banquet team to manage. Some clubs add a 30 to 45 minute show after dinner too.",
        "Private club rooms have high standards, and the best nights feel effortless for the staff while members talk about them all week. Soho House, Rolls-Royce and Taittinger have all trusted me with their rooms.",
        "If you have a member event in {{upcoming_quarter}} that deserves more than the usual, I would love fifteen minutes to hear about it. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Close-up magic built for private club rooms."
    },
    {
      "subject": "A small evening for Rolls-Royce",
      "paragraphs": [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        "Would a quick call make sense for something on your calendar? [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Thirty clients, one room, and a host who looked brilliant."
    },
    {
      "subject": "Closing the loop, {{first}}",
      "paragraphs": [
        "Hi {{first}},",
        "I'll keep this short. If a member evening or wine dinner ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Magic at the cocktail hour, a short show after dinner, or both. I handle the details so you don't have to.",
        "Whenever the timing is right, my calendar is here. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "One last note, and the door stays open."
    }
  ],
  "restaurant": [
    {
      "subject": "An idea for {{company}}'s dining room",
      "paragraphs": [
        "Hi {{first}},",
        "I'm Scott Syme, a Magic Castle magician here in Los Angeles. I perform close-up magic and mind reading table-side in dining rooms, lounges and private dining events, right in your guests' hands. No stage, no AV, nothing that gets in the way of service.",
        "I was the resident magician at Arden for a year and a half, and I have also performed at Soho House and at tastings for Taittinger and Cazcanes Tequila. When it is done right, guests linger longer, order another round, and bring friends back the next week to show them.",
        "If you are looking for something fresh for a weekly night or private dining in {{upcoming_quarter}}, I would love fifteen minutes to hear about your room. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Table-side magic that keeps guests ordering another round."
    },
    {
      "subject": "A small evening for Rolls-Royce",
      "paragraphs": [
        "Hi {{first}},",
        "One more thought since my last note. I performed at a private reception for Rolls-Royce. Thirty guests, all clients of the brand, in a room where every person mattered.",
        "By the end of the night, guests were pulling friends over to watch. Afterward, the host told me several guests asked her how she found me. That is the goal every time: your guests give you the credit.",
        "Planning it is the easy part. I arrive early, need no stage or AV, and work around your run of show. You get one less thing to worry about.",
        "Would a quick call make sense for something on your calendar? [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "Thirty clients, one room, and a host who looked brilliant."
    },
    {
      "subject": "Closing the loop, {{first}}",
      "paragraphs": [
        "Hi {{first}},",
        "I'll keep this short. If a weekly night or private dining event ever needs something guests will talk about on the way home, I'd love to be your call.",
        "Table-side magic during service, a short private dining show, or both. I handle the details so you don't have to.",
        "Whenever the timing is right, my calendar is here. [Grab a time here.]",
        "Please let me know if there is anything I can do for you.",
        "Best,\n-Scott"
      ],
      "preheader": "One last note, and the door stays open."
    }
  ]
};

describe("locked cold sequences: 8 buckets, 3 emails each", () => {
  it("has exactly the eight locked buckets, three steps each", () => {
    expect([...LOCKED_COLD_BUCKETS].sort()).toEqual(
      ["corporate_planner", "country_club", "nonprofit", "pr_agency", "restaurant", "spirits", "talent", "wedding_planner"],
    );
    expect(LOCKED_COLD_STEPS).toBe(3);
    for (const b of LOCKED_COLD_BUCKETS) expect(LOCKED_COLD_SEQUENCES[b], b).toHaveLength(3);
  });

  for (const b of LOCKED_COLD_BUCKETS) {
    for (const step of [0, 1, 2]) {
      it(`${b} email ${step + 1} matches the locked copy word for word`, () => {
        const want = LOCKED[b][step];
        const got = LOCKED_COLD_SEQUENCES[b][step];
        expect(got.subject).toBe(want.subject);
        expect(got.preheader).toBe(want.preheader);
        expect(got.paragraphs.map((p) => p.split(GRAB_LINK).join("Grab a time here."))).toEqual(want.paragraphs);
      });

      for (const style of ["plain", "dark"] as const) {
        it(`${b} email ${step + 1} (${style}) ends with Best, / -Scott and nothing after it`, () => {
          const r = renderLockedColdEmail(b, step, "Dana", "Acme", '<a href="https://example.com">Grab a time here.</a>', style)!;
          expect(r).not.toBeNull();
          const text = decode(r.innerHtml).trim();
          expect(text.endsWith("Best,\n-Scott")).toBe(true);
          expect(text).not.toContain("- Scott");
          expect(r.innerHtml).not.toContain("(424) 394-1850");
          expect(r.innerHtml).toContain(">Grab a time here.</a>");
          expect(r.innerHtml).not.toContain(GRAB_LINK);
        });
      }
    }
  }

  it("no locked email hardcodes a season, quarter or year, and none uses an em dash", () => {
    for (const b of LOCKED_COLD_BUCKETS) {
      for (const e of LOCKED_COLD_SEQUENCES[b]) {
        const all = [e.subject, e.preheader, ...e.paragraphs].join("\n");
        expect(all, b).not.toMatch(/\b20\d\d\b/);
        expect(all, b).not.toMatch(/\bQ[1-4]\b/);
        expect(all, b).not.toMatch(/\b(spring|summer|fall|autumn|winter)\b/i);
        expect(all, b).not.toContain("\u2014");
      }
    }
  });
});

describe("merge fields and season rendering", () => {
  it("fills first name and company", () => {
    const r = renderLockedColdEmail("corporate_planner", 0, "Dana", "Acme", "Grab a time here.", "plain")!;
    expect(r.subject).toBe("An idea for Acme's next client evening");
    expect(r.innerHtml).toContain("Hi Dana,");
    const last = renderLockedColdEmail("talent", 2, "Dana", "Acme", "Grab a time here.", "dark")!;
    expect(last.subject).toBe("Closing the loop, Dana");
  });

  it("falls back safely when the company or first name is blank", () => {
    expect(renderLockedColdEmail("restaurant", 0, "Dana", null, "x", "plain")!.subject).toBe("An idea for your dining room");
    expect(renderLockedColdEmail("spirits", 0, "Dana", "  ", "x", "plain")!.subject).toBe("An idea for your next tasting");
    expect(renderLockedColdEmail("nonprofit", 0, "", "Acme", "x", "plain")!.innerHtml).toContain("Hi there,");
    expect(fillColdMergeFields("at {{company}}", "a", null)).toBe("at your company");
  });

  it("escapes HTML in names and companies", () => {
    const r = renderLockedColdEmail("talent", 0, "<b>Dana</b>", "A&B \"Co\"", "x", "plain")!;
    expect(r.innerHtml).toContain("Hi &lt;b&gt;Dana&lt;/b&gt;,");
    expect(r.subject).toBe('An idea for A&B "Co"\'s next private event');
  });

  it("{{upcoming_quarter}} renders from the send date, with a safe fallback", () => {
    const pt = (d: string) => new Date(`${d}T12:00:00-08:00`);
    const r = renderLockedColdEmail("corporate_planner", 0, "Dana", "Acme", "x", "plain")!;
    expect(r.innerHtml).toContain("{{upcoming_quarter}}");
    expect(renderSeasonPlaceholders(r.innerHtml, pt("2026-12-16"))).toContain("in Q1 2027 that deserves");
    expect(renderSeasonPlaceholders(r.innerHtml, pt("2027-04-02"))).toContain("in Q3 2027 that deserves");
    const w = renderLockedColdEmail("wedding_planner", 0, "Dana", null, "x", "plain")!;
    expect(renderSeasonPlaceholders(w.subject, pt("2026-12-16"))).toBe("An idea for your Q1 2027 wedding cocktail hours");
    const bad = renderSeasonPlaceholders(r.innerHtml, "not a date");
    expect(bad).not.toContain("{{upcoming_quarter}}");
    for (const b of LOCKED_COLD_BUCKETS) {
      for (const step of [0, 1, 2]) {
        const e = renderLockedColdEmail(b, step, "Dana", "Acme", "x", "plain")!;
        for (const s of [e.subject, e.preheader, e.innerHtml]) {
          expect(renderSeasonPlaceholders(s, pt("2026-12-16"))).not.toMatch(/{{[^}]+}}/);
        }
      }
    }
  });

  it("returns null for other buckets or steps outside 0 to 2", () => {
    expect(renderLockedColdEmail("nightlife", 0, "a", "b", "x", "plain")).toBeNull();
    expect(renderLockedColdEmail("charity_golf", 0, "a", "b", "x", "plain")).toBeNull();
    expect(renderLockedColdEmail("talent", 3, "a", "b", "x", "dark")).toBeNull();
    expect(renderLockedColdEmail("talent", -1, "a", "b", "x", "dark")).toBeNull();
  });
});

describe("cold-drip wiring", () => {
  it("uses the locked sequences for the eight buckets and ends them after three emails", () => {
    const src = cold();
    expect(src).toContain('from "../_shared/cold-locked-sequences.ts"');
    expect(src).toContain("renderLockedColdEmail(");
    expect(src).toMatch(/isLockedColdBucket\(cat\)\s*\?\s*LOCKED_COLD_STEPS/);
  });

  it("sends cold outreach from scott@hello.whiterabbitla.com with replies to Scott's main inbox", () => {
    expect(COLD_FROM).toBe("Scott Syme <scott@hello.whiterabbitla.com>");
    expect(COLD_REPLY_TO).toBe("scott.syme@whiterabbitla.com");
    const src = cold();
    expect(src).toContain("from: COLD_FROM,");
    expect(src).toContain("reply_to: COLD_REPLY_TO,");
    expect(src).not.toContain('from: "Scott Syme <scott.syme@whiterabbitla.com>"');
  });

  it("hello.whiterabbitla.com is not used by any other sender", () => {
    const root = "supabase/functions";
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const ent of readdirSync(dir, { withFileTypes: true })) {
        const p = `${dir}/${ent.name}`;
        if (ent.isDirectory()) walk(p);
        else if (/\.(ts|tsx|js)$/.test(ent.name) && read(p).includes("hello.whiterabbitla.com")) hits.push(p);
      }
    };
    walk(root);
    expect(hits.sort()).toEqual(["supabase/functions/_shared/cold-locked-sequences.ts", "supabase/functions/cold-drip/index.ts"]);
  });

  it("keeps the kill switches, stop guard, claim-before-send and dry run in place", () => {
    const src = cold();
    expect(flags.COLD_DRIP_ENABLED).toBe(false);
    expect(flags.HOLIDAY_PUSHES_ENABLED).toBe(false);
    expect(src).toContain("if (!dryRun && !COLD_DRIP_ENABLED)");
    expect(src).toContain('shouldStopEmailing(supabase, campaign.email, { context: "cold" })');
    expect(src).toContain('"Idempotency-Key": `cold-${campaign.id}-step-${step}`');
    expect(src).toContain("commercialFooterHtml(");
  });
});
