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

  it("uses the approved plain-language copy", () => {
    expect(reasons).toContain("Close-up magic and a parlor show in your space.");
    expect(reasons).toContain("Close-up is strolling magic at the guests' side. The parlor show is built in the host's own home, ballroom or suite, with curtains and a staged setting, so the room becomes a private theatre.");
    expect(reasons).toContain("For private parties, corporate events and weddings.");
    expect(reasons).toContain("White Rabbit is based in Los Angeles and travels nationwide, by reservation.");
    expect(reasons).toContain("Scott Syme, White Rabbit's principal magician.");
    expect(reasons).toContain("A Magic Castle member, he performs the close-up and the parlor show.");
    expect(reasons).not.toMatch(/\u2014|&mdash;|—/);
    expect(reasons).not.toMatch(/<em\b|italic/);
    expect(reasons).not.toMatch(/\$\d/);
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