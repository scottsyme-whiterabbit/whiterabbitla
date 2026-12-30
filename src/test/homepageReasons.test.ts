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
    expect(reasons).toContain("wr-evening-panel");
    const reasonsAt = afterLogos.indexOf("{/* Three reasons */}");
    const citiesAt = afterLogos.indexOf("{/* Cities */}");
    const essayAt = afterLogos.indexOf("{/* The Experience Teaser */}");
    expect(reasonsAt).toBeGreaterThan(-1);
    expect(citiesAt).toBeGreaterThan(reasonsAt);
    expect(essayAt).toBeGreaterThan(citiesAt);
  });

  it("uses one accessible heading with the new title", () => {
    expect(reasons).toContain("<EveningEditorialList />");
    expect(reasons).not.toContain("RIGHT THIS WAY");
    expect(reasons).not.toContain("Your evening awaits");
    expect(reasons).toMatch(/<h2 id="wr-reasons-heading" className="sr-only">\s*How your evening lights up: close-up and parlor magic with Scott Syme, for private events in Los Angeles and beyond\s*<\/h2>/);
    expect(reasons.match(/<h2\b/g)).toHaveLength(1);
    expect(reasons).toMatch(/<p className="wr-evening-title" aria-hidden="true">\s*How your evening lights up\s*<\/p>/);
    expect(reasons).toMatch(/<p className="wr-evening-subtitle">\s*A magician host who works with you to make your evening brilliant\.\s*<\/p>/);
  });

  it("stacks on phones and uses balanced columns on desktop, with all text kept visible", () => {
    expect(reasons).not.toContain("EveningCardsRail");
    const list = read("src/components/EveningEditorialList.tsx");
    expect(list).toContain('<ol className="wr-evening-list"');
    expect(list).not.toMatch(/overflow-x|snap-|line-clamp|truncate|preventDefault|onTouch|\u2014|\$\d/);
    expect(list).not.toMatch(/[\u2018\u2019]/);
    const css = read("src/styles/home-restyle.css");
    const editorial = css.split("/* ---------- How your evening lights up: editorial list ---------- */")[1] ?? "";
    expect(editorial).toMatch(/\.wr-restyle \.wr-rs-reasons \.wr-evening-list \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/);
    expect(editorial).toContain("grid-template-columns: repeat(6, minmax(0, 1fr))");
    expect(reasons).not.toMatch(/line-clamp|truncate|display:\s*none/);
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