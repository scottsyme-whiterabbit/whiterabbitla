import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const homepage = read("src/pages/Index.tsx");
const shell = read("index.html");
const title = "Scott Syme, Los Angeles Private Magician | White Rabbit LA";
const description = "Scott Syme is a Los Angeles magician and Magic Castle member who performs close-up and parlor magic for private parties, corporate evenings, and weddings. By appointment.";

describe("homepage SEO", () => {
  it("uses the exact homepage title and description", () => {
    expect(homepage.match(/const seoTitle = "([^"]+)";/)?.[1]).toBe(title);
    expect(homepage.match(/const seoDescription = "([^"]+)";/)?.[1]).toBe(description);
  });

  it("keeps both H1 spans and places the visible subhead immediately afterward", () => {
    const h1 = homepage.match(/<motion\.h1\b[\s\S]*?<\/motion\.h1>/)?.[0];
    expect(h1).toContain('<span className="block text-cream">Magic.</span>{" "}');
    expect(h1).toContain('<span className="block text-accent">Of course.</span>');
    expect(homepage).toMatch(/Of course\.<\/span>\s*<\/motion\.h1>\s*<motion\.p\b[^>]*>\s*Scott Syme, Los Angeles Private Magician\s*<\/motion\.p>/);
  });

  it("mirrors the exact title and description in all six static tags", () => {
    expect(shell.match(/<title>([^<]+)<\/title>/)?.[1]).toBe(title);
    const document = new DOMParser().parseFromString(shell, "text/html");
    for (const name of ["og:title", "twitter:title"]) {
      expect(document.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute("content")).toBe(title);
    }
    for (const name of ["description", "og:description", "twitter:description"]) {
      expect(document.querySelector(`meta[name="${name}"], meta[property="${name}"]`)?.getAttribute("content")).toBe(description);
    }
  });

  it("does not introduce aggregateRating", () => {
    expect(homepage).not.toContain("aggregateRating");
    expect(shell).not.toContain("aggregateRating");
  });
});