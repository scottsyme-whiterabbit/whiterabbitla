import { afterEach, describe, expect, it, vi } from "vitest";
import { setAdminPassword } from "@/lib/adminAuth";
import { downloadAgreementPdf } from "@/lib/downloadAgreementPdf";

describe("downloadAgreementPdf", () => {
  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
    setAdminPassword("");
  });

  it("posts agreement_pdf to newsletter-admin and triggers a PDF download", async () => {
    setAdminPassword("test-pw");
    const pdfBytes = "%PDF-1.4 sample";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        pdf_base64: btoa(pdfBytes),
        filename: "white-rabbit-agreement.pdf",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const createObjectURL = vi.fn().mockReturnValue("blob:pdf-url");
    const revokeObjectURL = vi.fn();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;

    const clickMock = vi.fn();
    const origCreate = document.createElement.bind(document);
    let createdAnchor: HTMLAnchorElement | null = null;
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const el = origCreate(tag);
      if (tag === "a") {
        createdAnchor = el as HTMLAnchorElement;
        vi.spyOn(createdAnchor, "click").mockImplementation(clickMock);
      }
      return el;
    });

    await downloadAgreementPdf("agr-123");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/functions\/v1\/newsletter-admin$/);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      action: "agreement_pdf",
      adminPassword: "test-pw",
      agreement_id: "agr-123",
    });
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0][0] as Blob;
    expect(blob.type).toBe("application/pdf");
    expect(createdAnchor?.href).toBe("blob:pdf-url");
    expect(createdAnchor?.download).toBe("white-rabbit-agreement.pdf");
    expect(clickMock).toHaveBeenCalledTimes(1);
  });

  it("throws the server error message when the request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: "Agreement not found" }),
      }),
    );

    await expect(downloadAgreementPdf("missing-id")).rejects.toThrow("Agreement not found");
  });

  it("throws a readable error when pdf_base64 is missing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ filename: "empty.pdf" }),
      }),
    );

    await expect(downloadAgreementPdf("agr-empty")).rejects.toThrow("Could not build the PDF");
  });
});