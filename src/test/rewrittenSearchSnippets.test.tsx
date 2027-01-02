import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ServiceAreaDetail from "../pages/ServiceAreaDetail";
import BlogArticleOrSeo from "../pages/BlogArticleOrSeo";
import { getSeoPageBySlug } from "../data/seoPages";
import { retiredCityRoutes } from "../data/retiredCityRoutes";

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  class IO {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() { return []; }
  }
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = IO;
});

let root: Root | undefined;
function render(path: string) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/areas/:citySlug" element={<ServiceAreaDetail />} />
        <Route path="/blog/:slug" element={<BlogArticleOrSeo />} />
      </Routes>
    </MemoryRouter>,
  ));
  return container;
}
const meta = (key: string) =>
  document.querySelector("meta[name='" + key + "'], meta[property='" + key + "']")?.getAttribute("content");

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
  document.head.innerHTML = "";
});

const cases = [
  {
    "path": "/areas/san-diego",
    "title": "San Diego Private Magician | Scott Syme",
    "description": "Scott Syme is a private magician for parties, corporate events, and weddings in San Diego. Invite this Magic Castle magician to perform for your guests.",
    "h1": "Magician in San Diego"
  },
  {
    "path": "/blog/best-magic-shows-new-york",
    "title": "Best Magic Shows in NYC | White Rabbit LA",
    "description": "Find the best magic shows in NYC, from Steve Cohen's Chamber Magic and Speakeasy Magick in Manhattan to intimate close-up shows at 69 Atlantic in Brooklyn.",
    "h1": "The Best Magic Experiences in New York City"
  },
  {
    "path": "/areas/los-angeles",
    "title": "Private Magician Across Los Angeles Neighborhoods",
    "description": "Scott Syme brings close-up magic to homes and event venues across Los Angeles, from small dinners in Silver Lake and Bel Air to larger evenings downtown.",
    "h1": "Hire a Magician in Los Angeles"
  },
  {
    "path": "/blog/west-hollywood-private-magic-show",
    "title": "Private Magician for West Hollywood Parties",
    "description": "Invite Scott Syme to your West Hollywood party or dinner. This Magic Castle magician performs close-up magic during cocktails and a parlor show afterward.",
    "h1": ""
  },
  {
    "path": "/blog/san-francisco-private-magic-show",
    "title": "San Francisco Private Magician | Scott Syme",
    "description": "Bring a magic show to your San Francisco party or dinner with Scott Syme, a private magician from the Magic Castle who performs close-up for your guests.",
    "h1": ""
  },
  {
    "path": "/areas/miami",
    "title": "Miami Private Magician | Scott Syme",
    "description": "Scott Syme is a private magician for corporate events, parties, and weddings in Miami. This Magic Castle magician brings close-up magic to your evening.",
    "h1": "Magician in Miami"
  }
];

describe("rewritten search snippets", () => {
  it.each(cases)("renders matching search and social metadata for $path", ({ path, title, description, h1 }) => {
    const page = render(path);
    expect(document.title).toBe(title);
    for (const key of ["og:title", "twitter:title"]) expect(meta(key)).toBe(title);
    for (const key of ["description", "og:description", "twitter:description"]) expect(meta(key)).toBe(description);
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://whiterabbitla.com" + path);
    expect(title.length).toBeLessThan(60);
    expect(description.length).toBeGreaterThanOrEqual(150);
    expect(description.length).toBeLessThanOrEqual(155);
    expect(title).not.toMatch(/luxury|private magic\b|—/i);
    expect(description).not.toContain("—");
    const heading = page.querySelector("h1")?.textContent?.trim();
    if (h1) expect(heading).toBe(h1);
    else expect(heading).toBe(getSeoPageBySlug(path.replace("/blog/", ""))?.heroHeadline);
  });

  it("leaves listing descriptions and the retired wedding post unchanged", () => {
    expect(getSeoPageBySlug("west-hollywood-private-magic-show")?.metaDescription).toBe(
      "Hire the best private magic show in West Hollywood. White Rabbit delivers luxury magic entertainment trusted by Netflix, Disney & Morgan Stanley. Check availability now.",
    );
    expect(getSeoPageBySlug("west-hollywood-wedding-magician")).toBeUndefined();
    expect(retiredCityRoutes).toContainEqual({ from: "/blog/west-hollywood-wedding-magician", to: "/areas/west-hollywood" });
  });
});
