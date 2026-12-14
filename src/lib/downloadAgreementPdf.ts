import { getAdminPassword } from "@/lib/adminAuth";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export async function downloadAgreementPdf(agreementId: string): Promise<void> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/newsletter-admin`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
    body: JSON.stringify({
      action: "agreement_pdf",
      adminPassword: getAdminPassword(),
      agreement_id: agreementId,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Request failed");
  }
  if (typeof data.pdf_base64 !== "string" || !data.pdf_base64) {
    throw new Error("Could not build the PDF");
  }
  const bin = atob(data.pdf_base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = data.filename || "agreement.pdf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}