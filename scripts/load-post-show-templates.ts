// Loads the post-show email templates out of the Deno function file so tests
// and the preview script can render them. No network, no database, no email:
// everything from the request handler down is cut off before the code runs,
// and the imports are replaced by the values passed in.
import { readFileSync } from "node:fs";
import ts from "typescript";
import { commercialFooterHtml } from "../supabase/functions/_shared/email-footer";
import { renderStationeryPostShow } from "../supabase/functions/_shared/stationery-email";

export const POST_SHOW_SOURCE = "supabase/functions/post-show-sequence/index.ts";
const HANDLER_MARKER = "// MAIN HANDLER";

export type PostShowEmail = { subject: string; preheader: string; html: string };
export type PostShowDeal = {
  id: string; contact_email: string; contact_name: string | null; company: string | null; event_type: string | null;
  event_date: string | null; location: string | null; post_show_step: number; post_show_started_at: string | null;
  post_show_last_sent_at: string | null; review_completed_at: string | null;
};
export type PostShowTemplates = {
  email1ThankYou: (deal: PostShowDeal) => PostShowEmail;
  email2Referral: (deal: PostShowDeal) => PostShowEmail;
  buildHolidayEmail: (deal: PostShowDeal, holiday: unknown) => PostShowEmail;
  HOLIDAYS: { key: string }[];
};

/** The templates as they run with the stationery switch off (false) or on (true). */
export function loadPostShowTemplates(stationery: boolean, source = readFileSync(POST_SHOW_SOURCE, "utf8")): PostShowTemplates {
  const cut = source.indexOf(HANDLER_MARKER);
  if (cut < 0) throw new Error("post-show handler marker not found");
  const templates = source.slice(0, source.lastIndexOf("\n", source.lastIndexOf("\n", cut) - 1))
    .split("\n").filter((line) => !/^import\s/.test(line)).join("\n");
  const js = ts.transpileModule(templates, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None } }).outputText;
  const run = new Function(
    "commercialFooterHtml", "STATIONERY_EMAILS_ENABLED", "renderStationeryPostShow",
    `${js}\nreturn { email1ThankYou, email2Referral, buildHolidayEmail, HOLIDAYS };`,
  );
  return run(commercialFooterHtml, stationery, renderStationeryPostShow) as PostShowTemplates;
}
