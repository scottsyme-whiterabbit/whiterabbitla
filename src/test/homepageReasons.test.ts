import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const homepage = read("src/pages/Index.tsx");
const sticky = read("src/components/StickyMobileCTA.tsx");

const afterLogos = homepage.split("IN GOOD COMPANY")[1] ?? "";
const reasons = afterLogos.split("{/* Cities */}")[0] ?? "";
const cities = afterLogos.split("{/* Cities */}")[1]?.split("{/* The Experience Teaser */}")[0] ?? "";
const experience = afterLogos.split("{/* The Experience Teaser */}")[0] ?? "";
const eyebrowClass = 'className="text-center font-sans text-[11px] tracking-[0.4em] uppercase text-gold mb-10"';

describe("homepage evening experience and cities band", () => {
  it("places the evening section after the logo strip and before the cities band", () => {
    expect(afterLogos).toContain("{/* Three reasons */}");
    expect(reasons).toContain('id="wr-reasons-heading"');
    expect(reasons).toContain("grid grid-cols-1 md:grid-cols-2");
    const reasonsAt = afterLogos.indexOf("{/* Three reasons */}");
    const citiesAt = afterLogos.indexOf("{/* Cities */}");
    const essayAt = afterLogos.indexOf("{/* The Experience Teaser */}");
    expect(reasonsAt).toBeGreaterThan(-1);
    expect(citiesAt).toBeGreaterThan(reasonsAt);
    expect(essayAt).toBeGreaterThan(citiesAt);
  });

  it("shows the new heading and keeps exactly one accessible sr-only h2", () => {
    expect(reasons).toContain("How your evening lights up");
    expect(reasons).not.toContain("Your evening awaits");
    expect(reasons).not.toContain("RIGHT THIS WAY");
    expect(reasons).toMatch(/<h2 id="wr-reasons-heading" className="sr-only">\s*How your evening lights up: close-up and parlor magic with Scott Syme, for private events in Los Angeles and beyond\s*<\/h2>/);
    expect(reasons.match(/<h2\b/g)).toHaveLength(1);
    expect(reasons).toMatch(/<p className="wr-evening-title" aria-hidden="true">\s*How your evening lights up\s*<\/p>/);
    expect(reasons).toMatch(/<p className="wr-evening-subtitle">\s*A magician host who works with you to make your evening brilliant\.\s*<\/p>/);
  });

  it("uses Scott's exact five numbered items", () => {
    const titles = [...reasons.matchAll(/<h3\b[^>]*>\s*([^<]*?)\s*<\/h3>/g)].map((match) => match[1].trim());
    expect(titles).toEqual(["Effortlessly elegant", "No one is put on the spot", "No stage required", "Nothing for you to manage", "Worth it by morning"]);
    const paragraphs = [...reasons.matchAll(/<p className="font-sans text-base[^>]*>\s*([^<]*?)\s*<\/p>/g)].map((match) => match[1].trim());
    expect(paragraphs).toEqual([
      "Guests come in as strangers and quickly bond over magic happening right in front of them and all around them. As word spreads that there's a magician present, the room finds its pulse.",
      "Each guest gets a moment that feels made just for them, laughing, gasping, and sometimes cheering as a card changes or a thought is read. Everyone is at ease in the care of a magician host.",
      "After dinner, the lights dim and your living room, terrace, or private dining room becomes an intimate theater. Things will float, thoughts will be read, and your biggest skeptic will need another drink.",
      "One call plans it, your proposal arrives the same day, and W-9 or COI paperwork comes back just as fast. I arrive early and move with your evening when dinner runs late or the toasts run long. You'll be proud to have me among your guests.",
      "Your phone starts lighting up. Guests call and text about the moment they still can't explain, and the evening you planned becomes the one everyone credits you for.",
    ]);
    expect([...reasons.matchAll(/<p className="font-sans text-xs text-accent mb-3 max-md:text-sm max-md:font-medium">(\d{2})<\/p>/g)].map((match) => match[1])).toEqual(["01", "02", "03", "04", "05"]);
    expect(reasons).not.toMatch(/\u2014|&mdash;|—/);
    const cardMarkup = reasons.split("<EveningCardsRail")[1]?.split("</EveningCardsRail>")[0] ?? "";
    expect(cardMarkup).toContain("wr-evening-headline");
    expect(cardMarkup).not.toMatch(/className="[^"]*\buppercase\b[^"]*"/);
    expect(reasons.replace(/sketchCheckoutKeys/g, "")).not.toMatch(/Check-in|Room service|Turndown|Concierge|Checkout|Your room comes to life|Close-up magic during cocktails|The parlor show|You get to be a guest|The morning after/);
    expect(homepage).not.toContain("EveningEditorialList");
    expect(reasons).not.toContain("wr-evening-panel");
    expect(reasons).not.toMatch(/<em\b|italic/);
    expect(reasons).not.toMatch(/\$\d/);
    // Apostrophes in this section match the rest of the homepage: straight, not curly.
    expect(reasons).not.toMatch(/[\u2018\u2019]/);
  });

  it("turns the five items into a swipe row on phones only, with all text kept visible", () => {
    const rail = reasons.match(/<EveningCardsRail\b[\s\S]*?>/)?.[0] ?? "";
    expect(rail).toContain('label="How your evening lights up"');
    expect(rail).toContain('titles={["Effortlessly elegant", "No one is put on the spot", "No stage required", "Nothing for you to manage", "Worth it by morning"]}');
    // Desktop keeps the same two column grid and gaps.
    expect(rail).toContain("grid grid-cols-1 md:grid-cols-2");
    expect(rail).toContain("md:gap-x-16 md:gap-y-14");
    // Every swipe class is phone only.
    for (const cls of ["flex", "overflow-x-auto", "snap-x", "snap-mandatory", "overscroll-x-contain", "-mx-6", "px-6"]) {
      expect(rail).toContain(`max-md:${cls}`);
    }
    const cards = [...reasons.matchAll(/<li className="([^"]*)">/g)].map((match) => match[1]);
    expect(cards).toHaveLength(5);
    for (const card of cards) {
      expect(card.split(" ").every((cls) => cls.startsWith("max-md:"))).toBe(true);
      expect(card).toContain("max-md:w-[82vw]");
      expect(card).toContain("max-md:snap-start");
      expect(card).toContain("max-md:border-accent/25");
    }
    expect(reasons).not.toMatch(/line-clamp|truncate|display:\s*none/);
    for (const card of cards) expect(card).not.toMatch(/hidden|invisible|opacity-0/);
    expect(reasons).not.toMatch(/preventDefault|onTouch/);
    const railSource = read("src/components/EveningCardsRail.tsx");
    expect(railSource).not.toMatch(/preventDefault|onTouch|touchstart|touchmove/);
    expect(railSource).toContain("{ passive: true }");
    expect(railSource).toContain('"(prefers-reduced-motion: reduce)"');
  });

  it("opens the booking quiz with the approved evening tracking", () => {
    expect(reasons).toMatch(/<Button\b[\s\S]*?>\s*Check your date\s*<\/Button>/);
    expect(reasons).toContain('track("hero_cta_clicked", { label: "Check your date evening awaits" });');
    expect(reasons).toContain('trackCTAClick("Check your date", "evening_awaits");');
    expect(reasons).toContain("openQuiz();");
  });

  it("gives the cities band a forest-dark background and keeps the city copy", () => {
    expect(cities).toContain("bg-forest-dark");
    expect(cities).toContain("text-cream");
    expect(cities).toContain('to="/areas/los-angeles"');
    expect(cities).toContain(">Los Angeles<");
    expect(cities).toContain(">New York<");
    expect(cities).toContain(">Miami<");
    expect(cities).toContain(">San Francisco<");
    expect(cities).toContain(">By invitation elsewhere<");
    expect(cities).toContain("Planning an evening in the city? See how to");
    expect(cities).toContain("hire a magician in Los Angeles");
    expect(cities).toContain("text-accent underline underline-offset-4");
    expect(cities).toContain("threeStars");
    expect(experience).not.toMatch(/\$\d/);
  });

  it("leaves the sticky Inquire bar and the logo strip unchanged", () => {
    expect(sticky).toContain('trackCTAClick("Inquire", "sticky_mobile")');
    expect(sticky).toContain('trackCTAClick("Inquire", "sticky_desktop")');
    expect(sticky).toMatch(/>\s*Inquire\s*</);
    expect(sticky).not.toContain("Check your date");
    const logos = homepage.split("{/* Client Logos")[1]?.split("{/* Three reasons */}")[0] ?? "";
    expect(logos).toContain("IN GOOD COMPANY");
    expect(logos).toContain("clients.map((client)");
  });
});
