import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { DEFAULT_PROPOSAL, ProposalView, type ProposalData, type ProposalReservation } from "@/pages/ProposalTemplate";
import { NEW_PROPOSAL_V2_DEFAULTS, galleryForNewProposal } from "@/pages/AdminProposals";
import {
  DEFAULT_GALLERY_KEYS,
  PROPOSAL_TEMPLATES,
  V2_DEFAULT_GALLERY_KEYS,
  photoKeyToSrc,
} from "@/data/proposalAssets";

const ON_CUE_LINE = "I wrap the moment your planner says, to the minute.";
const CELIA_GALLERY_KEYS = [
  "proposal-cards-detail",
  "gallery-1",
  "parlor-audience",
  "gallery-7",
  "gallery-setup",
  "curtain-greeting",
  "gallery-6",
  "upload:c1fe490d-8a38-4e14-89fa-1171552d90ec-IMG_0549.JPG",
  "upload:42d64743-184c-41f5-a51e-7f7f2d6f0608-IMG_0554.JPG",
  "upload:ada73250-5d52-4175-bc7d-eba963e26b7c-IMG_0553.JPG",
  "drive:1QFag_HC3lwF8ffHstaInV0YI8HatZErN",
  "drive:1y0YhYfmiVq_ETlxpJ7GKML5T3yhaAnop",
  "drive:10QLJN5tZhZKTI47kpoq4ApvhMJ-wzTlJ",
  "parlor-stage",
  "scott-cards",
];

let root: Root | undefined;
let container: HTMLDivElement | undefined;

const dataFor = (overrides: Partial<ProposalData> = {}): ProposalData => ({
  ...DEFAULT_PROPOSAL,
  first_name: "Avery",
  last_name: "Sample",
  timeline: [],
  gallery_photos: [],
  ...overrides,
});

const renderProposal = (overrides: Partial<ProposalData> = {}, reservation?: ProposalReservation) => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(<ProposalView data={dataFor(overrides)} reservation={reservation} />));
  return container;
};

const findText = (text: string) =>
  Array.from(container?.querySelectorAll("*") ?? [])
    .find((element) => element.textContent?.trim() === text) ?? null;

const plannerSection = () => {
  const section = findText("For Planners and Producers")?.closest("section");
  expect(section).not.toBeNull();
  return section as HTMLElement;
};

const imageSources = (element: HTMLElement) =>
  Array.from(element.querySelectorAll("img"))
    .map((image) => image.getAttribute("src"))
    .filter((src): src is string => Boolean(src));

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  container?.remove();
  container = undefined;
  document.body.innerHTML = "";
});

describe("template v2 On-Cue placement", () => {
  it("removes the top card and adds the exact line only to the planner bullets", () => {
    renderProposal({
      template_v2: true,
      hold_until: "2026-12-15",
      hold_display: "standard",
      castle_invitation: true,
    });

    expect(findText("The On-Cue Promise")).toBeNull();
    expect(plannerSection().textContent).toContain(ON_CUE_LINE);
    expect(document.body.textContent?.match(new RegExp(ON_CUE_LINE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"))).toHaveLength(1);
    expect(document.body.textContent).toContain("This date is held for you until December 15.");
    expect(findText("Your invitation to the Magic Castle.")).not.toBeNull();
  });

  it("keeps the legacy planner bullets unchanged and never adds the On-Cue line", () => {
    renderProposal({ template_v2: false });
    const planners = plannerSection();

    expect(findText("The On-Cue Promise")).toBeNull();
    expect(document.body.textContent).not.toContain(ON_CUE_LINE);
    for (const line of [
      "Fully self-contained, I bring my own lighting, drapes and sound",
      "W-9, COI and vendor forms returned same day",
      "One pre-event call so your run of show is exact",
    ]) {
      expect(planners.textContent).toContain(line);
    }
  });
});

describe("template v2 insurance limits", () => {
  const insurance = "Fully insured: $1M per occurrence, $2M aggregate. A certificate of insurance for your venue, on request.";
  const oldInsurance = "A certificate of insurance for your venue, on request.";
  const legacyPlanner = "W-9, COI and vendor forms returned same day";
  const tiers = () => [
    { ...DEFAULT_PROPOSAL.tiers[0], items: [oldInsurance, "Custom insurance arrangements remain unchanged."] },
    { ...DEFAULT_PROPOSAL.tiers[1], items: [oldInsurance] },
  ];
  const exactSpans = (element: Element, text: string) =>
    Array.from(element.querySelectorAll("span")).filter((span) => span.textContent === text);

  it("shows the exact limits once in planners and once in the v2 package lists without rewriting stored items", () => {
    const storedTiers = tiers();
    const original = structuredClone(storedTiers);
    const rendered = renderProposal({ template_v2: true, tiers: storedTiers });
    const planners = plannerSection();
    const packages = findText("Your Accommodations")?.closest("section");
    expect(packages).not.toBeNull();
    if (!packages) throw new Error("Missing packages section");

    expect(exactSpans(planners, insurance)).toHaveLength(1);
    expect(exactSpans(packages, insurance)).toHaveLength(1);
    expect(exactSpans(rendered, insurance)).toHaveLength(2);
    expect(planners.textContent).not.toContain(legacyPlanner);
    expect(exactSpans(packages, oldInsurance)).toHaveLength(0);
    expect(packages.textContent).toContain("Custom insurance arrangements remain unchanged.");
    expect(storedTiers).toEqual(original);
  });

  it.each([false, null, undefined])("preserves legacy planner and package wording when template_v2 is %s", (template_v2) => {
    const rendered = renderProposal({ template_v2, tiers: tiers() });
    expect(exactSpans(plannerSection(), legacyPlanner)).toHaveLength(1);
    expect(exactSpans(rendered, oldInsurance)).toHaveLength(2);
    expect(rendered.textContent).not.toContain(insurance);
  });

  it.each([true, false])("uses the same display-only rule for the reserved package when template_v2 is %s", (template_v2) => {
    const storedTiers = tiers();
    const rendered = renderProposal({ template_v2, tiers: storedTiers }, {
      tier_name: storedTiers[0].name, start_time: null, deposit_paid: true,
    });
    const reserved = findText("Your date is reserved")?.closest("section");
    expect(reserved).not.toBeNull();
    if (!reserved) throw new Error("Missing reservation section");
    expect(exactSpans(reserved, template_v2 ? insurance : oldInsurance)).toHaveLength(1);
    expect(exactSpans(rendered, insurance)).toHaveLength(template_v2 ? 2 : 0);
    expect(storedTiers[0].items[0]).toBe(oldInsurance);
  });
});

describe("template v2 gallery defaults", () => {
  it("stores Celia's exact 15-photo list in order and resolves every key", () => {
    expect(V2_DEFAULT_GALLERY_KEYS).toEqual(CELIA_GALLERY_KEYS);
    for (const key of CELIA_GALLERY_KEYS) {
      expect(photoKeyToSrc(key), key).not.toBeNull();
    }
  });

  it("uses Celia's list for a v2 proposal with an empty gallery", () => {
    const rendered = renderProposal({ template_v2: true, gallery_photos: [] });
    const expected = V2_DEFAULT_GALLERY_KEYS.map((key) => photoKeyToSrc(key));
    const actual = imageSources(rendered).filter((src) => expected.includes(src));

    expect(actual).toEqual(expected);
  });

  it("keeps a v2 proposal's own non-empty gallery", () => {
    const custom = ["gallery-2", "gallery-5"];
    const rendered = renderProposal({ template_v2: true, gallery_photos: custom });
    const expected = custom.map((key) => photoKeyToSrc(key));
    const sources = imageSources(rendered);

    expect(sources.filter((src) => expected.includes(src))).toEqual(expected);
    for (const key of V2_DEFAULT_GALLERY_KEYS.filter((key) => key.startsWith("drive:") || key.startsWith("upload:"))) {
      expect(sources).not.toContain(photoKeyToSrc(key));
    }
  });

  it("keeps the original default gallery for old-template proposals", () => {
    const rendered = renderProposal({ template_v2: false, gallery_photos: [] });
    const expected = DEFAULT_GALLERY_KEYS.map((key) => photoKeyToSrc(key));

    expect(imageSources(rendered).filter((src) => expected.includes(src))).toEqual(expected);
    expect(DEFAULT_GALLERY_KEYS).toEqual([
      "proposal-cards-detail",
      "gallery-1",
      "parlor-audience",
      "gallery-2",
      "gallery-7",
      "crowd-mirror",
      "gallery-setup",
      "curtain-greeting",
      "gallery-6",
      "gallery-5",
    ]);
  });

  it("preselects the v2 gallery for newly created proposals only", () => {
    expect(NEW_PROPOSAL_V2_DEFAULTS.template_v2).toBe(true);
    expect(NEW_PROPOSAL_V2_DEFAULTS.gallery_photos).toEqual(CELIA_GALLERY_KEYS);
    expect(NEW_PROPOSAL_V2_DEFAULTS.gallery_photos).not.toBe(V2_DEFAULT_GALLERY_KEYS);
  });

  it("uses Celia's list for new v2 event-type and copy paths without changing legacy selections", () => {
    for (const template of Object.values(PROPOSAL_TEMPLATES)) {
      const selected = galleryForNewProposal(true, template.gallery_photos);
      expect(selected).toEqual(CELIA_GALLERY_KEYS);
      expect(selected).not.toBe(V2_DEFAULT_GALLERY_KEYS);
      expect(galleryForNewProposal(false, template.gallery_photos)).toBe(template.gallery_photos);
    }

    const copiedGallery = ["gallery-2", "gallery-5"];
    expect(galleryForNewProposal(true, copiedGallery)).toEqual(CELIA_GALLERY_KEYS);
    expect(galleryForNewProposal(false, copiedGallery)).toBe(copiedGallery);
    expect(copiedGallery).toEqual(["gallery-2", "gallery-5"]);
  });
});
