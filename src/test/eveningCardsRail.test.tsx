import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import EveningEditorialList from "@/components/EveningEditorialList";

let root: Root | null = null;
let host: HTMLDivElement | null = null;

const expected = [
  ["01", "Effortlessly elegant", "Guests come in as strangers and quickly bond over magic happening right in front of them and all around them. As word spreads that there's a magician present, the room finds its pulse."],
  ["02", "No one is put on the spot", "Each guest gets a moment that feels made just for them, laughing, gasping, and sometimes cheering as a card changes or a thought is read. Everyone is at ease in the care of a magician host."],
  ["03", "No stage required", "After dinner, the lights dim and your living room, terrace, or private dining room becomes an intimate theater. Things will float, thoughts will be read, and your biggest skeptic will need another drink."],
  ["04", "Nothing for you to manage", "One call plans it, your proposal arrives the same day, and W-9 or COI paperwork comes back just as fast. I arrive early and move with your evening when dinner runs late or the toasts run long. You'll be proud to have me among your guests."],
  ["05", "Worth it by morning", "Your phone starts lighting up. Guests call and text about the moment they still can't explain, and the evening you planned becomes the one everyone credits you for."],
];

const renderList = () => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(<EveningEditorialList />));
  return host.querySelector("ol")!;
};

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe("Evening editorial list", () => {
  it("renders all five approved items exactly and in order", () => {
    const list = renderList();
    expect(list.getAttribute("role")).toBe("list");
    expect(list.getAttribute("aria-labelledby")).toBe("wr-reasons-heading");
    const rendered = Array.from(list.querySelectorAll(":scope > li")).map((li) =>
      Array.from(li.children).map((child) => child.textContent),
    );
    expect(rendered).toEqual(expected);
    expect(list.querySelectorAll("li > h3")).toHaveLength(5);
  });

  it("has no swipe controls, sketch icons, or old hotel labels", () => {
    const list = renderList();
    expect(host!.querySelectorAll("button, img, svg, .uppercase")).toHaveLength(0);
    expect(list.textContent).not.toMatch(/Check-in|Room service|Turndown|Concierge|Checkout|Your room comes to life|Close-up magic during cocktails|The parlor show|You get to be a guest|The morning after/);
  });
});
