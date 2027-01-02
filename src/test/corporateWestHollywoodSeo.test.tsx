import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ServicePage from "../pages/ServicePage";
import ServiceAreaDetail from "../pages/ServiceAreaDetail";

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
function render(path: string, route: string, element: ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path={route} element={element} /></Routes>
    </MemoryRouter>,
  ));
  return container;
}
const meta = (key: string) =>
  document.querySelector("meta[name='" + key + "'], meta[property='" + key + "']")?.getAttribute("content");
interface Schema { "@type": string; itemListElement: { name: string }[] }
const schemas = (): Schema[] =>
  Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
    .flatMap((s) => {
      const data = JSON.parse(s.textContent || "{}");
      const items = Array.isArray(data) ? data : [data];
      return items.flatMap((item) => item["@graph"] ?? [item]);
    });
function expectMetadata(title: string, description: string, path: string) {
  expect(document.title).toBe(title);
  for (const key of ["og:title", "twitter:title"]) expect(meta(key)).toBe(title);
  for (const key of ["description", "og:description", "twitter:description"]) expect(meta(key)).toBe(description);
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://whiterabbitla.com" + path);
}

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
  document.head.innerHTML = "";
});

describe("corporate and West Hollywood SEO titles", () => {
  it("keeps the corporate URL and uses the Los Angeles corporate magician name", () => {
    const page = render("/services/corporate-magician", "/services/:serviceSlug", <ServicePage />);
    const description = "Scott Syme is a Los Angeles corporate magician for galas, product launches, and offsites. He has performed close-up magic and mind reading for Netflix.";
    expectMetadata("Los Angeles Corporate Magician | Scott Syme, White Rabbit LA", description, "/services/corporate-magician");
    expect(page.querySelector("h1")?.textContent?.trim()).toBe("Los Angeles Corporate Magician");
    expect(schemas().find((s) => s["@type"] === "Service")).toMatchObject({
      name: "Los Angeles Corporate Magician",
      description,
    });
    const crumbs = schemas().find((s) => s["@type"] === "BreadcrumbList")!;
    expect(crumbs.itemListElement.at(-1).name).toBe("Los Angeles Corporate Magician");
  });

  it("uses the West Hollywood private magician search snippet at the same URL", () => {
    const page = render("/areas/west-hollywood", "/areas/:citySlug", <ServiceAreaDetail />);
    const title = "West Hollywood Private Magician | Scott Syme";
    const description = "Scott Syme is a private magician for parties, dinners, and weddings in West Hollywood. He performs at the Magic Castle and brings close-up magic to you.";
    expectMetadata(title, description, "/areas/west-hollywood");
    expect(title.length).toBeLessThan(60);
    expect(description.length).toBeGreaterThanOrEqual(150);
    expect(description.length).toBeLessThanOrEqual(155);
    expect(page.querySelector("h1")?.textContent?.trim()).toBe("Magician in West Hollywood");
  });

  it("leaves the default metadata on other areas unchanged", () => {
    render("/areas/bel-air", "/areas/:citySlug", <ServiceAreaDetail />);
    expectMetadata(
      "Bel Air Magician for Hire | White Rabbit LA",
      "Close-up magic and mentalism for luxury private events, weddings and corporate evenings in Bel Air. Magic Castle member, 5-star rated on Google.",
      "/areas/bel-air",
    );
  });

  it("keeps the Beverly Hills override", () => {
    render("/areas/beverly-hills", "/areas/:citySlug", <ServiceAreaDetail />);
    expect(document.title).toBe("Beverly Hills Magician, Magic Castle Pro | White Rabbit LA");
  });
});
