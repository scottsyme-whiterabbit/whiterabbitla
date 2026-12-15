import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ProposalSetupSection from "@/components/proposal/ProposalSetupSection";
import type { SetupPieces } from "@/lib/proposalSetup";

const table = { src: "/setup-table.webp", width: 590, height: 1000 };
const stage = { src: "/setup-stage.webp", width: 1400, height: 1026 };

const cases: Array<{
  name: string;
  pieces: SetupPieces;
  labels: string[];
  count: number | null;
}> = [
  { name: "table, stage, and lights", pieces: { table: true, stage: true, lights: true }, labels: ["THE TABLE", "THE STAGE"], count: 2 },
  { name: "table and lights", pieces: { table: true, stage: false, lights: true }, labels: ["THE TABLE"], count: 1 },
  { name: "stage and lights", pieces: { table: false, stage: true, lights: true }, labels: ["THE STAGE"], count: 1 },
  { name: "lights only", pieces: { table: false, stage: false, lights: true }, labels: [], count: null },
  { name: "table and stage", pieces: { table: true, stage: true, lights: false }, labels: ["THE TABLE", "THE STAGE"], count: 2 },
  { name: "table only", pieces: { table: true, stage: false, lights: false }, labels: ["THE TABLE"], count: 1 },
  { name: "stage only", pieces: { table: false, stage: true, lights: false }, labels: ["THE STAGE"], count: 1 },
];

describe("ProposalSetupSection", () => {
  it.each(cases)("lays out $name without a lights visual or an empty section", ({ pieces, labels, count }) => {
    const html = renderToStaticMarkup(<ProposalSetupSection table={table} stage={stage} pieces={pieces} />);

    expect(html).not.toContain("THE LIGHT");
    expect(html).not.toContain("Two stage lights and six uplights.");

    if (count === null) {
      expect(html).toBe("");
      return;
    }

    expect(html).toContain('aria-label="Your setup"');
    expect(html).toContain(`data-setup-count="${count}"`);
    for (const label of ["THE TABLE", "THE STAGE"]) {
      if (labels.includes(label)) expect(html).toContain(label);
      else expect(html).not.toContain(label);
    }
  });
});
