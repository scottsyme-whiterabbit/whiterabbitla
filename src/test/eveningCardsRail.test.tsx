import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import EveningCardsRail from "@/components/EveningCardsRail";

const titles = ["Effortlessly elegant", "No one is put on the spot", "No stage required", "Nothing for you to manage", "Worth it by morning"];

let root: Root | null = null;
let host: HTMLDivElement | null = null;

const renderRail = () => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(
      <EveningCardsRail label="How your evening lights up" titles={titles}>
        {titles.map((title) => (
          <li key={title}>
            <h3>{title}</h3>
          </li>
        ))}
      </EveningCardsRail>,
    );
  });
  const list = host.querySelector("ul")!;
  const dots = Array.from(host.querySelectorAll("button"));
  return { list, dots };
};

const current = (dots: HTMLButtonElement[]) => dots.map((dot) => dot.getAttribute("aria-current"));

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe("EveningCardsRail", () => {
  it("renders a named list with all five cards in the page", () => {
    const { list } = renderRail();
    expect(list.getAttribute("role")).toBe("list");
    expect(list.getAttribute("aria-label")).toBe("How your evening lights up");
    expect(Array.from(list.querySelectorAll("li h3")).map((h) => h.textContent)).toEqual(titles);
  });

  it("gives each dot a label and marks only the first as current to begin with", () => {
    const { dots } = renderRail();
    expect(dots.map((dot) => dot.getAttribute("aria-label"))).toEqual([
      "Show card 1 of 5: Effortlessly elegant",
      "Show card 2 of 5: No one is put on the spot",
      "Show card 3 of 5: No stage required",
      "Show card 4 of 5: Nothing for you to manage",
      "Show card 5 of 5: Worth it by morning",
    ]);
    expect(current(dots)).toEqual(["true", null, null, null, null]);
    expect(dots[0].parentElement?.className).toContain("md:hidden");
  });

  it("scrolls the tapped card into view and marks its dot current", () => {
    const { list, dots } = renderRail();
    const scrollTo = vi.fn();
    (list as unknown as { scrollTo: typeof scrollTo }).scrollTo = scrollTo;
    act(() => dots[2].click());
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo.mock.calls[0][0]).toMatchObject({ behavior: "smooth" });
    expect(current(dots)).toEqual([null, null, "true", null, null]);
  });

  it("jumps without animation when the visitor prefers reduced motion", () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
      onchange: null,
    })) as unknown as typeof window.matchMedia;
    try {
      const { list, dots } = renderRail();
      const scrollTo = vi.fn();
      (list as unknown as { scrollTo: typeof scrollTo }).scrollTo = scrollTo;
      act(() => dots[1].click());
      expect(scrollTo.mock.calls[0][0]).toMatchObject({ behavior: "auto" });
    } finally {
      window.matchMedia = original;
    }
  });
});
