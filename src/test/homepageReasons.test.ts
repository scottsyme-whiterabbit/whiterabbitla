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

describe("homepage three reasons and cities band", () => {
  it("places the three reasons after the logo strip and before the cities band", () => {
    expect(afterLogos).toContain("{/* Three reasons */}");
    expect(reasons).toContain('id="wr-reasons-heading"');
    expect(reasons).toContain("grid grid-cols-1 md:grid-cols-3");
    const reasonsAt = afterLogos.indexOf("{/* Three reasons */}");
    const citiesAt = afterLogos.indexOf("{/* Cities */}");
    const essayAt = afterLogos.indexOf("{/* The Experience Teaser */}");
    expect(reasonsAt).toBeGreaterThan(-1);
    expect(citiesAt).toBeGreaterThan(reasonsAt);
    expect(essayAt).toBeGreaterThan(citiesAt);
  });

  it("adds a RIGHT THIS WAY eyebrow styled like IN GOOD COMPANY", () => {
    const logos = homepage.split("{/* Client Logos")[1]?.split("{/* Three reasons */}")[0] ?? "";
    expect(logos).toContain(eyebrowClass);
    expect(reasons).toContain(eyebrowClass);
    expect(reasons).toContain("RIGHT THIS WAY");
    expect(reasons.indexOf("RIGHT THIS WAY")).toBeGreaterThan(reasons.indexOf('id="wr-reasons-heading"'));
    expect(reasons.indexOf("RIGHT THIS WAY")).toBeLessThan(reasons.indexOf("Close-up and Parlor Magic."));
  });

  it("uses Scott's approved three-reasons copy", () => {
    expect(reasons).toContain("Close-up and Parlor Magic.");
    expect(reasons).toContain("Close-up magic happens in the midst of your guests, typically during a cocktail hour. Parlor magic is the seated show after dinner. We dim the lights, draw the curtains, and turn your living room, ballroom or suite into a private theatre for the night.");
    expect(reasons).toContain("For private parties, corporate events and weddings.");
    expect(reasons).toContain("Every show is made for the room it's in. Guests put their phones down, then pull their friends over to see what just happened.");
    expect(reasons).toContain("Magic for Los Angeles and beyond.");
    expect(reasons).toContain("Scott Syme is based in Los Angeles and travels the country by reservation only. He's a Magic Castle member and belongs to the International Brotherhood of Magicians, so you're in very good hands with White Rabbit's world-class service.");
    expect(reasons).not.toContain("world class");
    expect(reasons).not.toMatch(/\u2014|&mdash;|—/);
    expect(reasons).not.toMatch(/<em\b|italic/);
    expect(reasons).not.toMatch(/\$\d/);
    // Apostrophes in this section match the rest of the homepage: straight, not curly.
    expect(reasons).not.toMatch(/[\u2018\u2019]/);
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