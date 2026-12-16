import { useEffect, useRef, useState, type ReactNode } from "react";
import { ClientFileProvider } from "@/components/admin/ClientFileContext";
import { toast } from "sonner";
import { Plus, Trash2, Copy, Send, Eye, ChevronDown, ChevronUp, X, Sparkles, Loader2, ArrowLeft, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, Check, Search } from "lucide-react";
import { filterProposals } from "@/lib/proposalListSearch";
import { proposalListStatus, formatListEventDate, type ProposalListStatus } from "@/lib/proposalListStatus";
import { standardDefaultFaqs, v2DefaultFaqs } from "../../supabase/functions/_shared/agreement-terms";
import { ProposalView, DEFAULT_PROPOSAL, V2_DEFAULT_PROPOSAL_FAQS, type ProposalData, type Tier, type TimelineItem, type FaqItem } from "./ProposalTemplate";
import { additionalTermsBlock } from "../../supabase/functions/_shared/agreement-terms";
import { BRAND_PHOTOS, DEFAULT_GALLERY_KEYS, V2_DEFAULT_GALLERY_KEYS, GALLERY_UPLOAD_PHOTOS, PROPOSAL_TEMPLATES, standardLinesForEventType, tierLinesForProposal, photoKeyToSrc, reviewsForEventType, ALL_PROPOSAL_REVIEWS, type ProposalReview } from "@/data/proposalAssets";
import { PRICING_TIER_SETS, pricingTiersForEventType, tiersHaveContent, type PricingTierSetName } from "@/data/pricingTierSets";
import { addLinesCascading, normalizeTiers } from "@/lib/proposalTiers";
import { StandardLinePicker } from "@/components/admin/StandardLinePicker";
import { DrivePhotoBank } from "@/components/DrivePhotoBank";
import { ExpandableField } from "@/components/admin/MobileTextEditor";
import { useAdminAuth } from "@/contexts/AdminAuthContext";
import AdminGate, { AdminSignOutButton } from "@/components/admin/AdminGate";
import { Switch } from "@/components/ui/switch";
import ResidencyAdmin from "@/components/admin/ResidencyAdmin";
import SignedAgreementsTab from "@/components/admin/SignedAgreementsTab";
import PaymentsTab from "@/components/admin/PaymentsTab";
import ProposalSendPreviewModal, { type ProposalSendDraft } from "@/components/admin/ProposalSendPreviewModal";
import { buildProposalSendMessage, defaultProposalSubject, proposalPublicLink } from "@/lib/proposalSendEmail";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const FN = `${SUPABASE_URL}/functions/v1/proposals-api`;

interface ProposalRow {
  id: string;
  slug: string;
  first_name: string;
  last_name: string;
  recipient_email: string | null;
  event_type: string;
  event_date: string;
  venue: string | null;
  sent_at: string | null;
  created_at: string;
  view_count?: number;
  last_viewed_at?: string | null;
  followup_step?: number;
  followup_paused?: boolean;
  last_followup_at?: string | null;
  hold_until?: string | null;
  template_v2?: boolean;
  signed_at?: string | null;
  invoice_status?: string | null;
  deal_stage?: string | null;
}

const STATUS_BADGE: Record<ProposalListStatus, string> = {
  Draft: "border-forest-dark/20 text-forest-dark/50 bg-white",
  Sent: "border-forest-dark/25 text-forest-dark/70 bg-cream",
  Viewed: "border-gold/50 text-gold bg-cream",
  Signed: "border-emerald-700/40 text-emerald-800 bg-emerald-50",
  "Deposit paid": "border-emerald-700/40 text-emerald-800 bg-emerald-50",
  Paid: "border-emerald-800 text-cream bg-emerald-800",
  "Hold expired": "border-red-500/30 text-red-500/80 bg-white",
  Lost: "border-red-500/30 text-red-500/80 bg-white",
};

function StatusBadge({ status }: { status: ProposalListStatus }) {
  return (
    <span className={`shrink-0 inline-flex items-center border px-2 py-0.5 text-[10px] uppercase tracking-widest font-medium ${STATUS_BADGE[status]}`}>
      {status}
    </span>
  );
}

interface FullProposal extends ProposalData {
  id: string;
  slug: string;
  sent_at?: string | null;
  deal_id?: string | null;
}

// A brand-new proposal starts on template v2. Opening an existing proposal
// never uses these: its stored values come back from the server.
export const NEW_PROPOSAL_V2_DEFAULTS = {
  template_v2: true,
  castle_invitation: false,
  hold_mode: "auto" as const,
  gallery_photos: [...V2_DEFAULT_GALLERY_KEYS],
  // Same defaults as always, with the payment answer from the shared v2 wording.
  faqs: V2_DEFAULT_PROPOSAL_FAQS,
};

// Only new v2 proposals inherit the shared gallery default. Legacy templates
// and every existing proposal keep their own stored or event-type selection.
export const galleryForNewProposal = (templateV2: boolean | null | undefined, fallback: string[]): string[] =>
  templateV2 === true ? [...V2_DEFAULT_GALLERY_KEYS] : fallback;

const EVENT_TYPES = ["Wedding", "Corporate Event", "Private Event", "Fundraiser", "Birthday", "Holiday Party"];

const formatRelative = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
};

/** Today in YYYY-MM-DD, local. */
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** "Fri 26 Sept" from a YYYY-MM-DD date. */
const formatHold = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

const addDaysISO = (d: string, days: number) => {
  const base = new Date(`${d}T12:00:00`);
  base.setDate(base.getDate() + days);
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}-${String(base.getDate()).padStart(2, "0")}`;
};

const AdminProposals = () => {
  // Shared admin auth (Google sign-in, memory-only password fallback).
  const { password, authed } = useAdminAuth();

  const [list, setList] = useState<ProposalRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const savingRef = useRef(false);
  const sendingRef = useRef(false);
  const [sendTarget, setSendTarget] = useState<FullProposal | ProposalRow | null>(null);
  const [sendDraft, setSendDraft] = useState<ProposalSendDraft | null>(null);
  const [editing, setEditing] = useState<FullProposal | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [activeTab, setActiveTab] = useState<"client" | "residency" | "signed" | "payments">("client");
  const [searchQuery, setSearchQuery] = useState("");
  const filteredList = filterProposals(list, searchQuery);

  useEffect(() => { if (authed) loadList(); }, [authed]);

  // Handle ?edit=<slug> — open a proposal straight from the Today screen
  useEffect(() => {
    if (!authed) return;
    const slug = new URLSearchParams(window.location.search).get("edit");
    if (slug) startEdit(slug);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed]);

  // Handle ?fromDeal=<id> — pre-fill a new proposal from a pipeline deal
  useEffect(() => {
    if (!authed) return;
    const params = new URLSearchParams(window.location.search);
    const dealId = params.get("fromDeal");
    if (!dealId) return;
    (async () => {
      try {
        const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
        const res = await fetch(`${SUPABASE_URL}/functions/v1/newsletter-admin`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
          body: JSON.stringify({ action: "get_deals", adminPassword: password }),
        });
        const j = await res.json();
        const deal = (j.deals || []).find((d: any) => d.id === dealId);
        if (!deal) { toast.error("Deal not found"); return; }
        const fullName = (deal.contact_name || "").trim();
        const [firstName, ...rest] = fullName.split(" ");
        const eventTypeMap: Record<string, string> = {
          corporate: "Corporate Event", wedding: "Wedding",
          private_party: "Private Event", parlor_show: "Private Event", other: "Private Event",
        };
        setEditing({
          ...DEFAULT_PROPOSAL,
          ...NEW_PROPOSAL_V2_DEFAULTS,
          id: "", slug: "",
          first_name: firstName || "",
          last_name: rest.join(" "),
          recipient_email: deal.contact_email || "",
          event_type: eventTypeMap[deal.event_type] || deal.event_type || "Private Event",
          tiers: tierLinesForProposal(pricingTiersForEventType(eventTypeMap[deal.event_type] || deal.event_type || "Private Event"), eventTypeMap[deal.event_type] || deal.event_type || "Private Event", true),
          event_date: deal.event_date || "",
          venue: deal.location || "",
          deal_id: deal.id,
        } as FullProposal);
        // Clean the URL so refresh doesn't re-trigger
        window.history.replaceState({}, "", "/admin/proposals");
        toast.success(`Started proposal for ${deal.contact_name || deal.contact_email}`);
      } catch (e) {
        toast.error("Failed to load deal");
      }
    })();
  }, [authed, password]);

  const apiCall = async (action: string, method: "GET" | "POST" = "GET", body?: any) => {
    const res = await fetch(`${FN}?action=${action}`, {
      method,
      headers: { "Content-Type": "application/json", "x-admin-password": password },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || "Request failed");
    return j;
  };

  const loadList = async () => {
    setLoading(true);
    try {
      const j = await apiCall("list");
      setList(j.proposals || []);
    } catch (e) { toast.error((e as Error).message); }
    setLoading(false);
  };

  const startNew = () => {
    setEditing({ ...DEFAULT_PROPOSAL, ...NEW_PROPOSAL_V2_DEFAULTS, tiers: tierLinesForProposal(pricingTiersForEventType(DEFAULT_PROPOSAL.event_type), DEFAULT_PROPOSAL.event_type, true), id: "", slug: "" } as FullProposal);
  };

  const startEdit = async (slug: string) => {
    try {
      // Identify ourselves as admin so this edit fetch is not logged as a client view.
      const res = await fetch(`${FN}?action=get&slug=${slug}`, {
        headers: { "x-admin-password": password },
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      setEditing({
        ...DEFAULT_PROPOSAL,
        ...j.proposal,
        tiers: normalizeTiers(j.proposal.tiers ?? DEFAULT_PROPOSAL.tiers),
        timeline: j.proposal.timeline ?? DEFAULT_PROPOSAL.timeline,
        faqs: j.proposal.faqs ?? DEFAULT_PROPOSAL.faqs,
        gallery_photos: j.proposal.gallery_photos ?? DEFAULT_PROPOSAL.gallery_photos,
        reviews: j.proposal.reviews ?? DEFAULT_PROPOSAL.reviews,
      });
    } catch (e) { toast.error((e as Error).message); }
  };

  const save = async () => {
    if (!editing || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const payload: any = { ...editing };
      // Strip server-managed fields and any empty id/slug to avoid invalid uuid syntax
      delete payload.created_at;
      delete payload.updated_at;
      const action = editing.id ? "update" : "create";
      if (!editing.id) {
        delete payload.id;
        if (!payload.slug) delete payload.slug;
      }
      const j = await apiCall(action, "POST", payload);
      toast.success(editing.id ? "Saved" : "Created");
      setEditing(j.proposal);
      loadList();
    } catch (e) { toast.error((e as Error).message); }
    finally { savingRef.current = false; setSaving(false); }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this proposal?")) return;
    try {
      await apiCall("delete", "POST", { id });
      toast.success("Deleted");
      loadList();
    } catch (e) { toast.error((e as Error).message); }
  };

  const toggleFollowupPause = async (p: ProposalRow) => {
    const paused = !p.followup_paused;
    setList((s) => s.map((r) => (r.id === p.id ? { ...r, followup_paused: paused } : r)));
    try {
      await apiCall("set_followup_pause", "POST", { id: p.id, paused });
      toast.success(paused ? "Follow-up paused" : "Follow-up resumed");
    } catch (e) {
      toast.error((e as Error).message);
      loadList();
    }
  };

  const setHold = async (p: ProposalRow, date: string) => {
    if (!date) return;
    const prev = p.hold_until || null;
    setList((s) => s.map((r) => (r.id === p.id ? { ...r, hold_until: date } : r)));
    try {
      const j = await apiCall("set_hold", "POST", { id: p.id, hold_until: date });
      toast.success(
        j?.notified
          ? `Hold moved to ${formatHold(date)}, client notified`
          : `Hold moved to ${formatHold(date)}`,
      );
    } catch (e) {
      setList((s) => s.map((r) => (r.id === p.id ? { ...r, hold_until: prev } : r)));
      toast.error((e as Error).message);
    }
  };

  const copyLink = (slug: string) => {
    const url = `${window.location.origin}/proposal/${slug}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copied");
  };

  const sendEmail = (proposal: FullProposal | ProposalRow) => {
    if (sendingRef.current) return;
    setSendTarget(proposal);
    const defaultMessage = buildProposalSendMessage({
      eventType: proposal.event_type,
      eventDate: proposal.event_date,
      holdUntil: "hold_until" in proposal ? proposal.hold_until : null,
      templateV2: proposal.template_v2 === true,
    });
    setSendDraft({
      to: proposal.recipient_email || "",
      subject: defaultProposalSubject(proposal.first_name),
      message: defaultMessage,
      defaultMessage,
    });
  };

  const closeSendPreview = () => {
    if (sendingRef.current) return;
    setSendTarget(null);
    setSendDraft(null);
  };

  const confirmSend = async () => {
    if (!sendTarget || !sendDraft) return;
    if (sendingRef.current) return;
    const to = sendDraft.to.trim();
    const subject = sendDraft.subject;
    const message = sendDraft.message;
    if (!to) { toast.error("Add a recipient email"); return; }
    if (!subject.trim()) { toast.error("Add a subject"); return; }
    sendingRef.current = true;
    setSending(true);
    const proposal = sendTarget;
    const link = proposalPublicLink(proposal.slug);
    try {
      await apiCall("send", "POST", { id: proposal.id, to, subject, message, link, firstName: proposal.first_name });
      toast.success("Email sent");
      setSendTarget(null);
      setSendDraft(null);
      loadList();
    } catch (e) { toast.error((e as Error).message); }
    finally { sendingRef.current = false; setSending(false); }
  };

  if (showPreview && editing) {
    return (
      <div className="min-h-screen bg-cream">
        <div className="sticky top-0 z-50 bg-forest-dark text-cream px-6 py-3 flex items-center justify-between">
          <span className="text-sm tracking-wider uppercase">Preview Mode</span>
          <button onClick={() => setShowPreview(false)} className="flex items-center gap-2 text-sm hover:text-gold">
            <X className="w-4 h-4" /> Close Preview
          </button>
        </div>
        <ProposalView data={editing} />
      </div>
    );
  }

  if (editing) {
    return <ProposalEditor proposal={editing} onChange={setEditing} onSave={save} saving={saving} onCancel={() => setEditing(null)} onPreview={() => setShowPreview(true)} list={list} password={password} loadFullProposal={async (slug) => { const res = await fetch(`${FN}?action=get&slug=${slug}`, { headers: { "x-admin-password": password } }); const j = await res.json(); if (!res.ok) throw new Error(j.error); return j.proposal; }} />;
  }

  return (
    <div className="min-h-screen bg-cream p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <a
              href="/admin/newsletter"
              className="inline-flex items-center justify-center w-10 h-10 border border-forest-dark/20 text-forest-dark hover:bg-white transition-colors"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </a>
            <div>
              <h1 className="font-serif text-3xl md:text-4xl text-forest-dark">Proposals</h1>
              <p className="text-sm text-forest-dark/60 mt-1">Build, preview, and send personalized proposals.</p>
            </div>
          </div>
          {activeTab === "client" && (
            <button
              onClick={startNew}
              className="hidden md:inline-flex bg-forest-dark text-cream px-5 py-3 items-center gap-2 hover:opacity-90"
            >
              <Plus className="w-4 h-4" /> New Proposal
            </button>
          )}
        </div>

        {/* Tab toggle */}
        <div className="flex border-b border-forest-dark/20 mb-6 flex-wrap">
          <a
            href="/admin/newsletter?tab=pipeline"
            className="px-5 py-3 text-sm tracking-wider uppercase text-forest-dark/50 hover:text-forest-dark transition-colors"
          >
            ← Pipeline
          </a>
          <button
            onClick={() => setActiveTab("client")}
            className={`px-5 py-3 text-sm tracking-wider uppercase transition-colors ${
              activeTab === "client"
                ? "border-b-2 border-forest-dark text-forest-dark font-medium"
                : "text-forest-dark/50 hover:text-forest-dark"
            }`}
          >
            Client Proposals
          </button>
          <button
            onClick={() => setActiveTab("residency")}
            className={`px-5 py-3 text-sm tracking-wider uppercase transition-colors ${
              activeTab === "residency"
                ? "border-b-2 border-forest-dark text-forest-dark font-medium"
                : "text-forest-dark/50 hover:text-forest-dark"
            }`}
          >
            Residency Pitches
          </button>
          <button
            onClick={() => setActiveTab("signed")}
            className={`px-5 py-3 text-sm tracking-wider uppercase transition-colors ${
              activeTab === "signed"
                ? "border-b-2 border-forest-dark text-forest-dark font-medium"
                : "text-forest-dark/50 hover:text-forest-dark"
            }`}
          >
            Signed Agreements
          </button>
          <button
            onClick={() => setActiveTab("payments")}
            className={`px-5 py-3 text-sm tracking-wider uppercase transition-colors ${
              activeTab === "payments"
                ? "border-b-2 border-forest-dark text-forest-dark font-medium"
                : "text-forest-dark/50 hover:text-forest-dark"
            }`}
          >
            Payments
          </button>
        </div>

        {activeTab === "residency" ? (
          <ResidencyAdmin password={password} />
        ) : activeTab === "signed" ? (
          <SignedAgreementsTab password={password} />
        ) : activeTab === "payments" ? (
          <PaymentsTab password={password} />
        ) : (
          <>
        {/* Mobile-prominent New Proposal CTA */}
        <button
          onClick={startNew}
          className="md:hidden w-full bg-forest-dark text-cream px-5 py-4 flex items-center justify-center gap-2 hover:opacity-90 shadow-md mb-6 text-base font-medium tracking-wide"
        >
          <Plus className="w-5 h-5" /> New Proposal
        </button>


        {loading ? (
          <div className="text-forest-dark/60">Loading…</div>
        ) : list.length === 0 ? (
          <div className="bg-white border border-forest-dark/10 p-10 text-center text-forest-dark/60">
            No proposals yet. Click "New Proposal" to start.
          </div>
        ) : (
          <>
          <div className="relative mb-4">
            <Search className="w-4 h-4 text-forest-dark/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search proposals by name, email, event, date, or venue"
              aria-label="Search proposals"
              className="w-full min-h-[44px] bg-white border border-forest-dark/20 pl-10 pr-11 text-forest-dark placeholder:text-forest-dark/40 focus:outline-none focus:border-forest-dark/50 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-0 top-0 h-full min-w-[44px] flex items-center justify-center hover:bg-cream"
              >
                <X className="w-4 h-4 text-forest-dark" />
              </button>
            )}
          </div>
          {filteredList.length === 0 ? (
            <div className="bg-white border border-forest-dark/10 p-10 text-center text-forest-dark/60">
              <div>No proposals match "{searchQuery}"</div>
              <button type="button" onClick={() => setSearchQuery("")} className="mt-4 px-4 min-h-[44px] text-sm border border-forest-dark/20 text-forest-dark hover:bg-cream">Clear search</button>
            </div>
          ) : (
          <div className="bg-white border border-forest-dark/10 divide-y divide-forest-dark/10">
            {filteredList.map((p) => (
              <div key={p.id} className="p-5 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:gap-x-4 md:gap-y-0">
                <div className="min-w-0 md:col-start-1 md:row-start-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="font-serif text-lg text-forest-dark truncate">{p.first_name} {p.last_name}</div>
                    <StatusBadge status={proposalListStatus(p)} />
                  </div>
                  <div className="text-sm text-forest-dark/60">
                    {p.event_type && <span className="block md:inline">{p.event_type}</span>}
                    {formatListEventDate(p.event_date) && (
                      <span className="block md:inline"><span className="hidden md:inline"> · </span>{formatListEventDate(p.event_date)}</span>
                    )}
                    {p.venue && <span className="block md:inline"><span className="hidden md:inline"> · </span>{p.venue}</span>}
                  </div>
                  <div className="text-xs text-forest-dark/40 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <span>/proposal/{p.slug}</span>
                    {p.sent_at && <span className="text-emerald-700">· Sent {new Date(p.sent_at).toLocaleDateString()}</span>}
                    {p.view_count ? (
                      <span className="text-gold font-medium">
                        · 👁 Viewed {p.view_count}× {p.last_viewed_at && `· last ${formatRelative(p.last_viewed_at)}`}
                      </span>
                    ) : p.sent_at ? (
                      <span className="text-forest-dark/40">· Not yet opened</span>
                     ) : null}
                     {p.sent_at && (
                       <span className="text-forest-dark/50">
                         · {p.followup_paused
                           ? "Follow-up paused"
                           : (p.followup_step ?? 0) >= 3
                             ? "Follow-up complete"
                             : `Follow-up ${p.followup_step ?? 0} of 3`}
                       </span>
                     )}
                     {p.sent_at && p.hold_until && (
                       <span className={p.hold_until < todayISO() ? "text-red-500/80" : "text-forest-dark/60"}>
                         · {p.hold_until < todayISO()
                           ? "Hold expired"
                           : `Hold expires ${formatHold(p.hold_until)}`}
                       </span>
                     )}
                   </div>
                 </div>
                   {p.sent_at && (
                     <div className="md:col-start-1 md:row-start-2 md:mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 order-last md:order-none">
                       <label className="inline-flex items-center gap-2 text-xs text-forest-dark/60 cursor-pointer">
                         <input
                           type="checkbox"
                           checked={!!p.followup_paused}
                           onChange={() => toggleFollowupPause(p)}
                           className="accent-forest-dark"
                         />
                         Pause follow-up
                       </label>
                       <div className="inline-flex flex-wrap items-center gap-2 text-xs text-forest-dark/60">
                         <span className="uppercase tracking-wide">Extend hold</span>
                         <input
                           type="date"
                           value={p.hold_until || ""}
                           min={addDaysISO(todayISO(), 1)}
                           onChange={(e) => setHold(p, e.target.value)}
                           className="border border-forest-dark/20 px-2 py-2 text-xs bg-white min-h-[40px]"
                         />
                         <button
                           onClick={() => setHold(p, addDaysISO(
                             p.hold_until && p.hold_until > todayISO() ? p.hold_until : todayISO(), 7))}
                           className="px-3 py-2 min-h-[40px] border border-forest-dark/20 hover:bg-cream"
                         >
                           +7 days
                         </button>
                         <button
                           onClick={() => setHold(p, addDaysISO(
                             p.hold_until && p.hold_until > todayISO() ? p.hold_until : todayISO(), 14))}
                           className="px-3 py-2 min-h-[40px] border border-forest-dark/20 hover:bg-cream"
                         >
                           +14 days
                         </button>
                       </div>
                     </div>
                   )}
                <div className="flex flex-wrap items-center gap-2 md:col-start-2 md:row-start-1 md:row-span-2 md:self-center">
                  <button onClick={() => copyLink(p.slug)} title="Copy link" className="min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 p-2 hover:bg-cream rounded"><Copy className="w-4 h-4 text-forest-dark" /></button>
                  <a href={`/proposal/${p.slug}`} target="_blank" rel="noopener noreferrer" title="View" className="min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 inline-flex items-center justify-center p-2 hover:bg-cream rounded"><Eye className="w-4 h-4 text-forest-dark" /></a>
                  <button onClick={() => sendEmail(p)} disabled={sending} title="Email" className="min-h-[44px] min-w-[44px] p-2 hover:bg-cream rounded disabled:opacity-40">{sending ? <Loader2 className="w-4 h-4 animate-spin text-forest-dark" /> : <Send className="w-4 h-4 text-forest-dark" />}</button>
                  <button onClick={() => startEdit(p.slug)} className="min-h-[44px] md:min-h-0 px-3 py-2 text-sm border border-forest-dark/20 hover:bg-cream">Edit</button>
                  <button onClick={() => remove(p.id)} title="Delete" className="min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 p-2 hover:bg-red-50 rounded"><Trash2 className="w-4 h-4 text-red-600" /></button>
                </div>
              </div>
            ))}
          </div>
          )}
          </>
        )}
          </>
        )}
      </div>
      {sendTarget && sendDraft && (
        <ProposalSendPreviewModal
          draft={sendDraft}
          firstName={sendTarget.first_name}
          link={proposalPublicLink(sendTarget.slug)}
          sending={sending}
          onChange={setSendDraft}
          onSend={confirmSend}
          onCancel={closeSendPreview}
        />
      )}
    </div>
  );
};

/* ===================== EDITOR ===================== */
function EditorSection({
  id,
  title,
  summary,
  openId,
  setOpenId,
  children,
}: {
  id: string;
  title: string;
  summary: string;
  openId: string | null;
  setOpenId: (id: string | null) => void;
  children: ReactNode;
}) {
  const isOpen = openId === id;

  return (
    <section className="mb-3">
      <button
        type="button"
        onClick={() => setOpenId(isOpen ? null : id)}
        className="flex min-h-[52px] w-full items-center gap-3 border border-forest-dark/15 bg-white px-4 py-3 text-left"
        aria-expanded={isOpen}
        aria-controls={`editor-section-${id}`}
      >
        <span className="text-base uppercase tracking-wider text-forest-dark">{title}</span>
        <span className="ml-auto min-w-0 truncate text-right text-sm text-forest-dark/60">{summary}</span>
        <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      <div
        id={`editor-section-${id}`}
        className={`border border-t-0 border-forest-dark/15 px-4 py-4 ${isOpen ? "" : "hidden"}`}
      >
        {children}
      </div>
    </section>
  );
}

const ProposalEditor = ({
  proposal, onChange, onSave, saving, onCancel, onPreview, list, password, loadFullProposal,
}: {
  proposal: FullProposal;
  onChange: (p: FullProposal) => void;
  onSave: () => void;
  saving: boolean;
  onCancel: () => void;
  onPreview: () => void;
  list: ProposalRow[];
  password: string;
  loadFullProposal: (slug: string) => Promise<FullProposal>;
}) => {
  const update = (patch: Partial<FullProposal>) => onChange({ ...proposal, ...patch });
  const isNew = !proposal.id;
  const [inquiryText, setInquiryText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [duplicateSlug, setDuplicateSlug] = useState("");
  const [contactQuery, setContactQuery] = useState("");
  const [contactResults, setContactResults] = useState<any[]>([]);
  const [contactLoading, setContactLoading] = useState(false);
  const [openId, setOpenId] = useState<string | null>("client");
  const [photoLibraryOpen, setPhotoLibraryOpen] = useState(false);

  useEffect(() => {
    const q = contactQuery.trim();
    if (q.length < 2) { setContactResults([]); return; }
    setContactLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${FN}?action=search_contacts&q=${encodeURIComponent(q)}`, {
          headers: { "x-admin-password": password },
        });
        const j = await res.json();
        setContactResults(j.results || []);
      } catch { setContactResults([]); }
      setContactLoading(false);
    }, 250);
    return () => clearTimeout(t);
  }, [contactQuery, password]);

  const applyContact = (c: any) => {
    const fullName = (c.name || "").trim();
    const [firstName, ...rest] = fullName.split(" ");
    const eventTypeMap: Record<string, string> = {
      corporate: "Corporate Event", wedding: "Wedding", private_party: "Private Event",
      parlor_show: "Private Event", other: "Private Event",
    };
    const mappedEventType = eventTypeMap[c.event_type] || c.event_type || proposal.event_type;
    update({
      first_name: firstName || proposal.first_name,
      last_name: rest.join(" ") || proposal.last_name,
      recipient_email: c.email || proposal.recipient_email,
      event_type: mappedEventType,
      event_date: c.event_date || proposal.event_date,
      venue: c.venue || proposal.venue,
      ...(c.deal_id ? { deal_id: c.deal_id } as any : {}),
    });
    setContactQuery("");
    setContactResults([]);
    toast.success(`Loaded ${c.name || c.email}${c.source === "deal" ? " linked to deal" : ""}`);
  };


  const applyTemplate = (eventType: string) => {
    const tpl = PROPOSAL_TEMPLATES[eventType];
    if (!tpl) return;
    if (tiersHaveContent(proposal.tiers) && !window.confirm("Replace the current pricing tiers?")) return;
    update({
      event_type: eventType,
      letter_intro: tpl.letter_intro,
      intro_paragraph: tpl.intro_paragraph,
      hero_image: tpl.hero_image,
      gallery_photos: galleryForNewProposal(proposal.template_v2, tpl.gallery_photos),
      timeline: tpl.timeline,
      tiers: tierLinesForProposal(pricingTiersForEventType(eventType), eventType, isNew),
      faqs: proposal.template_v2 === true ? v2DefaultFaqs(tpl.faqs) : tpl.faqs,
      closing_quote: tpl.closing_quote || "",
      closing_attribution: tpl.closing_attribution || "",
    });
    toast.success(`${eventType} template applied`);
  };

  const duplicateFrom = async () => {
    if (!duplicateSlug) return;
    try {
      const src = await loadFullProposal(duplicateSlug);
      // Clone everything except identity fields
      const { id, slug, sent_at, created_at, ...rest } = src as any;
      onChange({
        ...proposal,
        ...rest,
        gallery_photos: galleryForNewProposal(rest.template_v2, rest.gallery_photos || []),
      });
      toast.success("Cloned, update name, date, and venue");
    } catch (e) { toast.error((e as Error).message); }
  };

  const aiDraft = async () => {
    if (!inquiryText.trim()) { toast.error("Paste the inquiry text first"); return; }
    setAiLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/proposal-ai-draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": password },
        body: JSON.stringify({ inquiry_text: inquiryText }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "AI draft failed");
      const d = j.draft;
      // Apply event-type template first (if recognized) then overlay AI-extracted fields
      const tpl = PROPOSAL_TEMPLATES[d.event_type];
      // If AI extracted tier prices from the inquiry, overlay them onto template tiers
      const tp = d.tier_prices || {};
      const priceOverrides = [tp.tier_1, tp.tier_2, tp.tier_3];
      const tiersWithPricing = tpl?.tiers
        ? tierLinesForProposal(tpl.tiers, d.event_type || proposal.event_type, isNew).map((t, idx) =>
            priceOverrides[idx] ? { ...t, price: priceOverrides[idx] } : t
          )
        : proposal.tiers;
      if (tpl && tiersHaveContent(proposal.tiers) && !window.confirm("Replace the current pricing tiers?")) { setAiLoading(false); return; }
      onChange({
        ...proposal,
        first_name: d.first_name || proposal.first_name,
        last_name: d.last_name || proposal.last_name,
        recipient_email: d.recipient_email || proposal.recipient_email,
        event_type: d.event_type || proposal.event_type,
        event_date: d.event_date || proposal.event_date,
        venue: d.venue || proposal.venue,
        letter_intro: d.letter_intro || proposal.letter_intro,
        intro_paragraph: d.intro_paragraph || proposal.intro_paragraph,
        hero_image: tpl?.hero_image || proposal.hero_image,
        gallery_photos: tpl
          ? galleryForNewProposal(proposal.template_v2, tpl.gallery_photos)
          : proposal.gallery_photos,
        timeline: tpl?.timeline || proposal.timeline,
        tiers: tiersWithPricing,
        faqs: tpl?.faqs ? (proposal.template_v2 === true ? v2DefaultFaqs(tpl.faqs) : tpl.faqs) : proposal.faqs,
        closing_quote: tpl?.closing_quote ?? proposal.closing_quote,
      });

      toast.success("Draft ready, review and tweak");
      setInquiryText("");
    } catch (e) { toast.error((e as Error).message); }
    setAiLoading(false);
  };

  const [photoFilter, setPhotoFilter] = useState<"all" | "brand" | "drive" | "uploads">("all");

  const galleryKeys: string[] = (proposal.gallery_photos && proposal.gallery_photos.length > 0)
    ? proposal.gallery_photos
    : proposal.template_v2 === true ? V2_DEFAULT_GALLERY_KEYS : DEFAULT_GALLERY_KEYS;

  const togglePhoto = (key: string) => {
    const current = [...galleryKeys];
    const idx = current.indexOf(key);
    if (idx >= 0) {
      current.splice(idx, 1);
    } else {
      current.push(key);
    }
    update({ gallery_photos: current });
  };
  const resetGallery = () => update({ gallery_photos: [] });
  const moveGalleryPhoto = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= galleryKeys.length) return;
    const next = [...galleryKeys];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    update({ gallery_photos: next });
  };
  const removeGalleryPhoto = (key: string) => update({ gallery_photos: galleryKeys.filter((item) => item !== key) });

  const updateTier = (i: number, patch: Partial<Tier>) => {
    const tiers = [...proposal.tiers];
    tiers[i] = { ...tiers[i], ...patch };
    update({ tiers });
  };
  const removeTier = (i: number) => update({ tiers: proposal.tiers.filter((_, j) => j !== i) });
  const addTier = () => update({ tiers: [...proposal.tiers, { name: "New Tier", tagline: "", items: [], price: "", href: "", cta: "Reserve" }] });
  const loadTierSet = (setName: PricingTierSetName) => {
    if (tiersHaveContent(proposal.tiers) && !window.confirm("Replace the current pricing tiers?")) return;
    update({ tiers: tierLinesForProposal(PRICING_TIER_SETS[setName], proposal.event_type, isNew) });
  };

  const updateTimeline = (i: number, patch: Partial<TimelineItem>) => {
    const t = [...proposal.timeline]; t[i] = { ...t[i], ...patch }; update({ timeline: t });
  };
  const addTimeline = () => update({ timeline: [...proposal.timeline, { time: "", desc: "" }] });
  const removeTimeline = (i: number) => update({ timeline: proposal.timeline.filter((_, j) => j !== i) });
  const moveTimeline = (i: number, dir: -1 | 1) => {
    const t = [...proposal.timeline];
    const j = i + dir;
    if (j < 0 || j >= t.length) return;
    [t[i], t[j]] = [t[j], t[i]];
    update({ timeline: t });
  };


  const updateFaq = (i: number, patch: Partial<FaqItem>) => {
    const f = [...proposal.faqs]; f[i] = { ...f[i], ...patch }; update({ faqs: f });
  };
  const addFaq = () => update({ faqs: [...proposal.faqs, { q: "", a: "" }] });
  const removeFaq = (i: number) => update({ faqs: proposal.faqs.filter((_, j) => j !== i) });

  const customReviews = (proposal.reviews || []) as ProposalReview[];
  const isCustomReviews = customReviews.length > 0;
  const shownReviews: ProposalReview[] = isCustomReviews ? customReviews : reviewsForEventType(proposal.event_type);
  const setReviews = (r: ProposalReview[]) => update({ reviews: r.length ? r : null });
  const editReview = (i: number, patch: Partial<ProposalReview>) => {
    const r = [...shownReviews]; r[i] = { ...r[i], ...patch }; setReviews(r);
  };
  const moveReview = (i: number, d: number) => {
    const r = [...shownReviews]; const j = i + d; if (j < 0 || j >= r.length) return;
    [r[i], r[j]] = [r[j], r[i]]; setReviews(r);
  };
  const removeReview = (i: number) => {
    const r = shownReviews.filter((_, j) => j !== i);
    if (!r.length) { toast.error("Keep at least one review, or press Reset to defaults"); return; }
    setReviews(r);
  };
  const addStockReview = (idx: string) => {
    const r = ALL_PROPOSAL_REVIEWS[Number(idx)]; if (!r) return;
    if (shownReviews.some((x) => x.text === r.text)) { toast.error("Already on this proposal"); return; }
    setReviews([...shownReviews, { ...r }]);
  };
  const addCustomReview = () => setReviews([...shownReviews, { text: "", name: "", role: "" }]);

  const inputCls = "w-full min-h-[44px] border border-forest-dark/20 px-3 py-2 bg-white text-base";
  const labelCls = "block text-xs uppercase tracking-wider text-forest-dark/60 mb-1";
  const showSwitchCls = "data-[state=checked]:bg-forest-dark data-[state=unchecked]:bg-forest-dark/20";
  const sectionCls = "bg-white border border-forest-dark/10 p-6 mb-6";

  return (
    <div className="min-h-screen bg-cream p-4 md:p-10 [&_button]:!min-h-[44px] [&_button]:!text-base [&_input]:!min-h-[44px] [&_input]:!text-base [&_select]:!min-h-[44px] [&_select]:!text-base [&_textarea]:!min-h-[44px] [&_textarea]:!text-base">
      <div className="max-w-6xl mx-auto pb-24">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button onClick={onCancel} className="text-sm text-forest-dark/70 hover:text-forest-dark">← Back to list</button>
          <div className="flex gap-2">
            <button onClick={onPreview} className="px-4 py-2 border border-forest-dark/20 text-sm hover:bg-white flex items-center gap-2"><Eye className="w-4 h-4" /> Preview</button>
            <button onClick={onSave} disabled={saving} className="px-5 py-2 bg-forest-dark text-cream hover:opacity-90 disabled:opacity-50 flex items-center gap-2">{saving && <Loader2 className="w-4 h-4 animate-spin" />} {saving ? "Saving…" : "Save"}</button>
          </div>
        </div>

        <h1 className="font-serif text-3xl text-forest-dark mb-6">
          {[proposal.first_name, proposal.last_name].filter(Boolean).join(" ") || (proposal.id ? "Edit Proposal" : "New Proposal")}
          {proposal.slug && <span className="ml-3 text-sm text-forest-dark/50 font-sans">/proposal/{proposal.slug}</span>}
        </h1>

        <EditorSection id="client" title="Client and event" summary={([proposal.first_name, proposal.last_name].filter(Boolean).join(" ") && proposal.event_type ? `${[proposal.first_name, proposal.last_name].filter(Boolean).join(" ")} · ${proposal.event_type}` : [proposal.first_name, proposal.last_name].filter(Boolean).join(" ") || proposal.event_type || "Not set")} openId={openId} setOpenId={setOpenId}>
        {/* QUICK START, only on new proposals */}
        {isNew && (
          <div className="bg-forest-dark/5 border border-forest-dark/15 p-6 mb-6">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-gold" />
              <h2 className="font-serif text-xl text-forest-dark">Quick Start</h2>
              <span className="text-xs text-forest-dark/50">pick one to skip the blank page</span>
            </div>
            {/* Contact search */}
            <div className="mb-5 pb-5 border-b border-forest-dark/10">
              <label className={labelCls}>Look up existing contact (deal, inquiry, or subscriber)</label>
              <input
                type="text"
                value={contactQuery}
                onChange={(e) => setContactQuery(e.target.value)}
                placeholder="Search by name, email, or company…"
                className={inputCls}
              />
              {contactLoading && <p className="text-xs text-forest-dark/40 mt-2">Searching…</p>}
              {contactResults.length > 0 && (
                <div className="mt-2 bg-white border border-forest-dark/15 divide-y divide-forest-dark/10 max-h-64 overflow-y-auto">
                  {contactResults.map((c, i) => (
                    <button
                      key={i}
                      onClick={() => applyContact(c)}
                      className="w-full text-left px-3 py-2 hover:bg-cream flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm text-forest-dark font-medium">{c.name || c.email}</div>
                        <div className="text-xs text-forest-dark/50">
                          {c.email}
                          {c.company && ` · ${c.company}`}
                          {c.event_date && ` · ${c.event_date}`}
                          {c.venue && ` · ${c.venue}`}
                        </div>
                      </div>
                      <span className={`text-[10px] tracking-wider uppercase px-2 py-0.5 ${
                        c.source === "deal" ? "bg-forest-dark text-cream" :
                        c.source === "inquiry" ? "bg-gold/20 text-forest-dark" : "bg-forest-dark/10 text-forest-dark/70"
                      }`}>
                        {c.source}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {proposal.deal_id && (
                <p className="text-xs text-emerald-700 mt-2">✓ Linked to pipeline deal, signing this proposal will auto-move it to Booked.</p>
              )}
            </div>


            {/* AI auto-draft */}
            <div className="mb-5">
              <label className={labelCls}>Auto-draft from inquiry text</label>
              <textarea
                className={inputCls + " min-h-[100px]"}
                placeholder="Paste their inquiry email or your call notes here. AI will pull out name, date, venue, event type, and write a personalized opening in your voice."
                value={inquiryText}
                onChange={(e) => setInquiryText(e.target.value)}
              />
              <button
                onClick={aiDraft}
                disabled={aiLoading || !inquiryText.trim()}
                className="mt-2 px-4 py-2 bg-forest-dark text-cream text-sm hover:opacity-90 disabled:opacity-40 flex items-center gap-2"
              >
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {aiLoading ? "Drafting…" : "Auto-draft proposal"}
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-4 pt-4 border-t border-forest-dark/10">
              {/* Event-type templates */}
              <div>
                <label className={labelCls}>Start from event-type template</label>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(PROPOSAL_TEMPLATES).map((t) => (
                    <button key={t} onClick={() => applyTemplate(t)} className="px-3 py-1.5 text-xs border border-forest-dark/25 hover:bg-forest-dark hover:text-cream transition-colors">
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Duplicate from previous */}
              <div>
                <label className={labelCls}>Or duplicate from a previous proposal</label>
                <div className="flex gap-2">
                  <select className={inputCls} value={duplicateSlug} onChange={(e) => setDuplicateSlug(e.target.value)}>
                    <option value="">pick a proposal, </option>
                    {list.map((p) => (
                      <option key={p.id} value={p.slug}>
                        {p.first_name} {p.last_name} · {p.event_type}
                      </option>
                    ))}
                  </select>
                  <button onClick={duplicateFrom} disabled={!duplicateSlug} className="px-4 py-2 bg-forest-dark text-cream text-sm whitespace-nowrap hover:opacity-90 disabled:opacity-40">
                    Clone
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Recipient */}
        <div className={sectionCls}>
          <h2 className="font-serif text-xl text-forest-dark mb-4">Recipient & Event</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div><label className={labelCls}>First name</label><input className={inputCls} value={proposal.first_name} onChange={(e) => update({ first_name: e.target.value })} /></div>
            <div><label className={labelCls}>Last name</label><input className={inputCls} value={proposal.last_name} onChange={(e) => update({ last_name: e.target.value })} /></div>
            <div><label className={labelCls}>Recipient email</label><input className={inputCls} value={proposal.recipient_email || ""} onChange={(e) => update({ recipient_email: e.target.value })} /></div>
            <div>
              <label className={labelCls}>Event type</label>
              <select
                className={inputCls}
                value={proposal.event_type}
                onChange={(e) => {
                  const t = e.target.value;
                  const tpl = PROPOSAL_TEMPLATES[t];
                  if (tiersHaveContent(proposal.tiers) && !window.confirm("Replace the current pricing tiers?")) return;
                  update({
                    event_type: t,
                    tiers: tierLinesForProposal(pricingTiersForEventType(t), t, isNew),
                    ...(tpl ? { closing_quote: tpl.closing_quote || "", closing_attribution: tpl.closing_attribution || "" } : {}),
                  });
                }}
              >
                {EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="md:col-span-2 rounded-md border border-forest-dark/10 bg-cream/60 p-3">
              <div className="flex items-center justify-between mb-2">
                <p className={labelCls + " mb-0"}>Reviews shown on this proposal</p>
                {isCustomReviews && (
                  <button type="button" onClick={() => update({ reviews: null })} className="text-[11px] underline text-forest-dark/60 hover:text-forest-dark">Reset to defaults</button>
                )}
              </div>
              <div className="space-y-3">
                {shownReviews.map((r, i) => (
                  <div key={i} className="bg-white border border-forest-dark/10 p-2 space-y-1.5">
                    <textarea className={inputCls + " min-h-[60px]"} placeholder="Review text" value={r.text} onChange={(e) => editReview(i, { text: e.target.value })} />
                    <div className="flex gap-2">
                      <input className={inputCls} placeholder="Name" value={r.name} onChange={(e) => editReview(i, { name: e.target.value })} />
                      <input className={inputCls} placeholder="Role or event" value={r.role} onChange={(e) => editReview(i, { role: e.target.value })} />
                      <button type="button" onClick={() => moveReview(i, -1)} className="px-2 text-forest-dark/60 hover:text-forest-dark" aria-label="Move up"><ArrowUp className="w-4 h-4" /></button>
                      <button type="button" onClick={() => moveReview(i, 1)} className="px-2 text-forest-dark/60 hover:text-forest-dark" aria-label="Move down"><ArrowDown className="w-4 h-4" /></button>
                      <button type="button" onClick={() => removeReview(i)} className="px-2 text-red-700/70 hover:text-red-700" aria-label="Remove review"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row gap-2 mt-3">
                <select className={inputCls} value="" onChange={(e) => addStockReview(e.target.value)}>
                  <option value="">Add a review from the library…</option>
                  {ALL_PROPOSAL_REVIEWS.map((r, i) => (
                    <option key={i} value={i}>{r.name} · {r.role} · {r.text.length > 50 ? r.text.slice(0, 50) + "…" : r.text}</option>
                  ))}
                </select>
                <button type="button" onClick={addCustomReview} className="px-3 py-2 border border-forest-dark/20 bg-white text-sm whitespace-nowrap flex items-center gap-1"><Plus className="w-4 h-4" /> Write your own</button>
              </div>
              <p className="text-[11px] text-forest-dark/50 mt-2">{isCustomReviews ? "Custom set for this proposal." : "Standard set: Don Cheadle plus two matched to the event type. Edit, add or remove to customize."} Three reads best.</p>
            </div>
            <div><label className={labelCls}>Event date (display)</label><input className={inputCls} placeholder="June 14, 2026" value={proposal.event_date} onChange={(e) => update({ event_date: e.target.value })} /></div>
            <div><label className={labelCls}>Venue</label><input className={inputCls} value={proposal.venue || ""} onChange={(e) => update({ venue: e.target.value })} /></div>

          </div>
        </div>

        </EditorSection>

        <EditorSection id="letter" title="Letter" summary={proposal.letter_intro?.trim() ? `${proposal.letter_intro.trim().slice(0, 40)}…` : "Empty"} openId={openId} setOpenId={setOpenId}>
        <div className={sectionCls}>
          <h2 className="font-serif text-xl text-forest-dark mb-2">Opening Letter Line</h2>
          <p className="text-xs text-forest-dark/60 mb-3">Optional opening line after their name. Leave blank to skip.</p>
          <ExpandableField
            label="Opening letter line"
            className={inputCls + " min-h-[80px]"}
            placeholder="Thank you for the time on the phone. I enjoyed it more than you know."
            value={proposal.letter_intro || ""}
            onChange={(v) => update({ letter_intro: v })}
          />
        </div>

        {/* Intro */}
        <div className={sectionCls}>
          <h2 className="font-serif text-xl text-forest-dark mb-4">Your Reservation (intro paragraph)</h2>
          <ExpandableField label="Your Reservation (intro paragraph)" className={inputCls + " min-h-[140px]"} value={proposal.intro_paragraph} onChange={(v) => update({ intro_paragraph: v })} />
        </div>

        </EditorSection>

        <EditorSection id="photos" title="Photos" summary={`${galleryKeys.length} selected`} openId={openId} setOpenId={setOpenId}>
        {/* GALLERY PHOTOS picker */}
        <div className={sectionCls}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-serif text-xl text-forest-dark">Gallery Photos</h2>
            <button onClick={resetGallery} className="text-xs text-forest-dark/60 hover:text-forest-dark underline">Reset to defaults</button>
          </div>
          <p className="text-xs text-forest-dark/60 mb-4">
            {proposal.gallery_photos && proposal.gallery_photos.length > 0
              ? `Custom selection, ${proposal.gallery_photos.length} photo${proposal.gallery_photos.length === 1 ? "" : "s"} chosen.`
              : "Using the default gallery. Click any photo to start a custom selection for this proposal."}
          </p>

          {galleryKeys.length > 0 && (
            <div className="mb-5">
              <div className={labelCls}>Selected</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: "0.5rem" }}>
                {galleryKeys.map((key, index) => {
                  const src = photoKeyToSrc(key);
                  return <div key={key} className="relative border border-forest-dark/15 bg-white">
                    {src ? <img src={src} alt="" className="h-24 w-full object-cover" loading="lazy" decoding="async" /> : <div className="h-24 bg-forest-dark/5" />}
                    <span className="absolute left-1 top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-gold px-1 text-xs font-bold text-forest-dark">{index + 1}</span>
                    <div className="grid grid-cols-3">
                      <button type="button" onClick={() => moveGalleryPhoto(index, -1)} disabled={index === 0} aria-label={`Move photo ${index + 1} earlier`} className="min-h-[44px] flex items-center justify-center border-r border-forest-dark/10 disabled:opacity-25"><ChevronLeft className="h-4 w-4" /></button>
                      <button type="button" onClick={() => moveGalleryPhoto(index, 1)} disabled={index === galleryKeys.length - 1} aria-label={`Move photo ${index + 1} later`} className="min-h-[44px] flex items-center justify-center border-r border-forest-dark/10 disabled:opacity-25"><ChevronRight className="h-4 w-4" /></button>
                      <button type="button" onClick={() => removeGalleryPhoto(key)} aria-label={`Remove photo ${index + 1}`} className="min-h-[44px] flex items-center justify-center text-red-700"><X className="h-4 w-4" /></button>
                    </div>
                  </div>;
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 mb-4">
            {(["all", "brand", "drive", "uploads"] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setPhotoFilter(filter)}
                className={`px-4 py-2 border transition-colors ${
                  photoFilter === filter
                    ? "border-forest-dark bg-forest-dark text-cream"
                    : "border-forest-dark/20 bg-white text-forest-dark hover:border-forest-dark"
                }`}
              >
                {filter[0].toUpperCase() + filter.slice(1)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPhotoLibraryOpen((open) => !open)}
            className="mb-4 flex min-h-[44px] items-center gap-2 border border-forest-dark/20 bg-white px-4 py-2 text-base text-forest-dark"
            aria-expanded={photoLibraryOpen}
          >
            {photoLibraryOpen ? "Hide photo library" : "Add photos"}
            <ChevronDown className={`h-4 w-4 transition-transform ${photoLibraryOpen ? "rotate-180" : ""}`} />
          </button>
          <div className={photoLibraryOpen ? "max-md:fixed max-md:inset-0 max-md:z-[90] max-md:overflow-y-auto max-md:overscroll-contain max-md:bg-cream max-md:px-4 max-md:pb-32" : "hidden"}>
          <div className="md:hidden sticky top-0 z-10 -mx-4 mb-3 border-b border-forest-dark/10 bg-cream px-4 pb-3" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-serif text-xl text-forest-dark">Choose photos</h3>
              <span className="text-sm text-forest-dark/70">{galleryKeys.length} selected</span>
            </div>
            <div className="flex gap-2 overflow-x-auto">
              {(["all", "brand", "drive", "uploads"] as const).map((filter) => (
                <button key={filter} type="button" onClick={() => setPhotoFilter(filter)} className={`shrink-0 px-4 py-2 border ${photoFilter === filter ? "border-forest-dark bg-forest-dark text-cream" : "border-forest-dark/20 bg-white text-forest-dark"}`}>
                  {filter[0].toUpperCase() + filter.slice(1)}
                </button>
              ))}
            </div>
          </div>
          {(photoFilter === "brand" || photoFilter === "uploads") && (
            <div className="grid grid-cols-2 gap-3 md:max-h-[420px] md:overflow-y-auto md:pr-1 md:gap-2 md:[grid-template-columns:repeat(auto-fill,minmax(110px,1fr))]">
              {(photoFilter === "uploads" ? GALLERY_UPLOAD_PHOTOS : BRAND_PHOTOS.filter((photo) => !photo.key.startsWith("upload:"))).map((p) => {
                const selected = galleryKeys.includes(p.key);
                const order = selected ? galleryKeys.indexOf(p.key) + 1 : null;
                return (
                  <PhotoTile key={p.key} photo={p} selected={selected} order={order} onPick={() => togglePhoto(p.key)} />
                );
              })}
            </div>
          )}
          {(photoFilter === "all" || photoFilter === "drive") && (
            <DrivePhotoBank
              password={password}
              showManager
              mobileLarge
              selectedFileIds={galleryKeys
                .filter((k) => k.startsWith("drive:"))
                .map((k) => k.slice(6))}
              onPick={(fileId) => togglePhoto(`drive:${fileId}`)}
              beforeFiles={photoFilter === "all" ? BRAND_PHOTOS.map((p) => {
                const selected = galleryKeys.includes(p.key);
                return <PhotoTile key={p.key} photo={p} selected={selected} order={selected ? galleryKeys.indexOf(p.key) + 1 : null} onPick={() => togglePhoto(p.key)} />;
              }) : undefined}
            />
          )}

          <div className="md:hidden fixed inset-x-0 bottom-0 z-[95] border-t border-forest-dark/10 bg-white px-4 pt-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
            <button type="button" onClick={() => setPhotoLibraryOpen(false)} className="w-full min-h-[52px] bg-forest-dark text-cream text-base">
              Done, {galleryKeys.length} photo{galleryKeys.length === 1 ? "" : "s"} selected
            </button>
          </div>
          </div>
        </div>

        </EditorSection>

        <EditorSection id="pricing" title="Pricing" summary={proposal.tiers?.find((tier) => tier.recommended)?.name ? `${proposal.tiers?.length ?? 0} tiers · ${proposal.tiers?.find((tier) => tier.recommended)?.name}` : `${proposal.tiers?.length ?? 0} tiers`} openId={openId} setOpenId={setOpenId}>
        {/* Load pricing tiers */}
        <div className={sectionCls}>
          <h2 className="font-serif text-xl text-forest-dark mb-2">Load pricing tiers</h2>
          <p className="text-xs text-forest-dark/60 mb-3">
            Pick a set to drop in its three tiers. Everything stays fully editable below. If tiers already exist here, it asks first.
          </p>
          <select
            className={inputCls}
            defaultValue=""
            aria-label="Load pricing tiers"
            onChange={(e) => {
              const value = e.target.value;
              e.currentTarget.value = "";
              if (value === "Wedding" || value === "Corporate" || value === "General") loadTierSet(value);
            }}
          >
            <option value="" disabled>Load pricing tiers</option>
            <option value="Wedding">Wedding</option>
            <option value="Corporate">Corporate</option>
            <option value="General">General</option>
          </select>
        </div>

        {/* Tiers */}
        <div className={sectionCls}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl text-forest-dark">Pricing Tiers</h2>
            <button onClick={addTier} className="text-sm text-forest-dark/70 hover:text-forest-dark flex items-center gap-1"><Plus className="w-4 h-4" /> Add Tier</button>
          </div>
          {proposal.tiers.map((tier, i) => (
            <TierEditor key={i} eventType={proposal.event_type} tier={tier} onChange={(patch) => updateTier(i, patch)} onAddStandardLines={(lines) => update({ tiers: addLinesCascading(proposal.tiers, i, lines) })} onRemove={() => removeTier(i)} index={i} />
          ))}
        </div>

        {/* What shows on the proposal */}
        <div className={sectionCls}>
          <h2 className="font-serif text-xl text-forest-dark mb-4">What shows on the proposal</h2>
          {([
            ["show_curtain", "Curtain photo (Your Setup)"],
            ["show_table", "Cocktail table photo (Your Setup)"],
          ] as const).map(([field, label]) => {
            const override = proposal[field];
            const isSet = typeof override === "boolean";
            return (
              <div key={field} className="flex items-center gap-3 min-h-[44px]">
                <Switch
                  aria-label={label}
                  className={showSwitchCls}
                  // No override: an unsent or unsigned proposal shows every setup photo today.
                  checked={isSet ? override : true}
                  onCheckedChange={(on) => update({ [field]: on })}
                />
                <span className="text-base text-forest-dark">{label}</span>
                {isSet && (
                  <button
                    type="button"
                    onClick={() => update({ [field]: null })}
                    className="ml-auto text-xs text-forest-dark/60 underline hover:text-forest-dark"
                  >
                    Reset to package
                  </button>
                )}
              </div>
            );
          })}
          <div className="flex items-center gap-3 min-h-[44px]">
            <Switch
              aria-label="Magic Castle invitation badge"
              className={showSwitchCls}
              checked={proposal.castle_invitation === true}
              onCheckedChange={(on) => update({ castle_invitation: on })}
            />
            <span className="text-base text-forest-dark">Magic Castle invitation badge</span>
          </div>
          <p className="text-xs text-forest-dark/60 mt-2">Follows the package until you change it.</p>
        </div>

        </EditorSection>

        <EditorSection id="timeline" title="Timeline" summary={proposal.timeline?.length ? `${proposal.timeline.length} rows` : "Empty"} openId={openId} setOpenId={setOpenId}>
        {/* Timeline */}
        <div className={sectionCls}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl text-forest-dark">Timeline</h2>
            <button onClick={addTimeline} className="text-sm text-forest-dark/70 hover:text-forest-dark flex items-center gap-1"><Plus className="w-4 h-4" /> Add</button>
          </div>
          {proposal.timeline.map((t, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 mb-3 items-center">
              <input className={inputCls + " col-span-3"} placeholder="6:30 PM" value={t.time} onChange={(e) => updateTimeline(i, { time: e.target.value })} />
              <input className={inputCls + " col-span-6"} placeholder="Description" value={t.desc} onChange={(e) => updateTimeline(i, { desc: e.target.value })} />
              <div className="col-span-3 flex items-center justify-end gap-1">
                <button onClick={() => moveTimeline(i, -1)} disabled={i === 0} title="Move up" className="p-1.5 min-h-[44px] min-w-[44px] flex items-center justify-center border border-forest-dark/15 text-forest-dark hover:bg-cream disabled:opacity-30 disabled:cursor-not-allowed"><ArrowUp className="w-4 h-4" /></button>
                <button onClick={() => moveTimeline(i, 1)} disabled={i === proposal.timeline.length - 1} title="Move down" className="p-1.5 min-h-[44px] min-w-[44px] flex items-center justify-center border border-forest-dark/15 text-forest-dark hover:bg-cream disabled:opacity-30 disabled:cursor-not-allowed"><ArrowDown className="w-4 h-4" /></button>
                <button onClick={() => removeTimeline(i)} title="Remove" className="p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))}

        </div>

        </EditorSection>

        <EditorSection id="faqs" title="FAQs" summary={proposal.faqs?.length ? `${proposal.faqs.length} questions` : "Empty"} openId={openId} setOpenId={setOpenId}>
        {/* FAQs */}
        <div className={sectionCls}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl text-forest-dark">FAQs</h2>
            <button onClick={addFaq} className="text-sm text-forest-dark/70 hover:text-forest-dark flex items-center gap-1"><Plus className="w-4 h-4" /> Add</button>
          </div>
          {proposal.faqs.map((f, i) => (
            <div key={i} className="mb-4 border-l-2 border-gold/40 pl-4">
              <input className={inputCls + " mb-2 font-medium"} placeholder="Question" value={f.q} onChange={(e) => updateFaq(i, { q: e.target.value })} />
              <textarea className={inputCls + " min-h-[80px]"} placeholder="Answer" value={f.a} onChange={(e) => updateFaq(i, { a: e.target.value })} />
              <button onClick={() => removeFaq(i)} className="text-xs text-red-600 mt-1 hover:underline">Remove</button>
            </div>
          ))}
        </div>

        </EditorSection>

        <EditorSection id="closing" title="Closing" summary={proposal.closing_quote?.trim() ? `${proposal.closing_quote.trim().slice(0, 40)}…` : "Empty"} openId={openId} setOpenId={setOpenId}>
        {/* Closing */}
        <div className={sectionCls}>
          <h2 className="font-serif text-xl text-forest-dark mb-4">Closing</h2>
          <label className={labelCls}>Closing quote (optional)</label>
          <input className={inputCls + " mb-3"} value={proposal.closing_quote || ""} onChange={(e) => update({ closing_quote: e.target.value })} />
        </div>

        {/* Agreement terms */}
        <div className={sectionCls + " border-2 border-gold/40"}>
          <h2 className="font-serif text-xl text-forest-dark mb-4">Agreement terms</h2>
          <label className="flex items-start gap-3 min-h-[44px] cursor-pointer mb-1">
            <input
              type="checkbox"
              className="mt-1 h-6 w-6 shrink-0"
              checked={proposal.omit_photography === true}
              onChange={(e) => update({ omit_photography: e.target.checked })}
            />
            <span className="text-base text-forest-dark">Remove the photography and video clause</span>
          </label>
          <p className="text-xs text-forest-dark/60 mb-5 pl-9">Use when a client asks not to be photographed or filmed.</p>

          <label className="flex items-start gap-3 min-h-[44px] cursor-pointer mb-1">
            <input
              type="checkbox"
              className="mt-1 h-6 w-6 shrink-0"
              checked={proposal.template_v2 === true}
              onChange={(e) => update(isNew
                // A NEW proposal's untouched payment answer follows the template; saved proposals keep their FAQs.
                ? { template_v2: e.target.checked, faqs: e.target.checked ? v2DefaultFaqs(proposal.faqs) : standardDefaultFaqs(proposal.faqs) }
                : { template_v2: e.target.checked })}
            />
            <span className="text-base text-forest-dark">Template v2 (new layout)</span>
          </label>
          <label className="flex items-start gap-3 min-h-[44px] cursor-pointer mb-3">
            <input
              type="checkbox"
              className="mt-1 h-6 w-6 shrink-0"
              checked={proposal.castle_invitation === true}
              onChange={(e) => update({ castle_invitation: e.target.checked })}
            />
            <span className="text-base text-forest-dark">Magic Castle invitation badge</span>
          </label>
          <label className={labelCls}>Hold display</label>
          <select
            className={inputCls + " mb-5"}
            value={proposal.hold_mode || "auto"}
            onChange={(e) => update({ hold_mode: e.target.value as "auto" | "standard" | "competing" | "off" })}
          >
            <option value="auto">Auto</option>
            <option value="standard">Standard</option>
            <option value="competing">Competing</option>
            <option value="off">Off</option>
          </select>

          <label className={labelCls}>Additional terms</label>
          <ExpandableField
            label="Additional terms"
            rows={6}
            className="w-full border border-forest-dark/20 px-3 py-2 bg-white text-base min-h-[44px]"
            value={proposal.special_terms || ""}
            onChange={(v) => update({ special_terms: v })}
          />
          <p className="text-xs text-forest-dark/60 mt-1 mb-4">Appears in the signed agreement as Additional Terms Agreed, directly above your contact details. Anything written here overrides the standard terms where they conflict.</p>

          <div className={labelCls}>Preview in the agreement</div>
          <pre className="whitespace-pre-wrap font-sans text-sm text-forest-dark/80 bg-cream/60 border border-forest-dark/10 p-3 min-h-[44px]">
            {additionalTermsBlock(proposal.special_terms).trimEnd() || "Nothing added. The agreement uses the standard terms."}
          </pre>
        </div>

        </EditorSection>

        <div className="flex justify-end gap-2 sticky bottom-4">
          <button onClick={onPreview} className="px-4 py-2 border border-forest-dark/20 bg-white text-sm hover:bg-cream flex items-center gap-2"><Eye className="w-4 h-4" /> Preview</button>
          <button onClick={onSave} disabled={saving} className="px-6 py-2 bg-forest-dark text-cream hover:opacity-90 disabled:opacity-50 flex items-center gap-2">{saving && <Loader2 className="w-4 h-4 animate-spin" />} {saving ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </div>
  );
};

const PhotoTile = ({ photo, selected, order, onPick }: { photo: { key: string; src: string; label: string }; selected: boolean; order: number | null; onPick: () => void }) => (
  <div className="min-w-0">
    <button type="button" onClick={onPick} title={photo.label} aria-pressed={selected} className={`relative w-full aspect-square overflow-hidden border-2 transition-all ${selected ? "border-gold ring-2 ring-gold/30" : "border-transparent hover:border-forest-dark/40"}`}>
      <img src={photo.src} alt={photo.label} loading="lazy" decoding="async" className="w-full h-full object-cover" />
      {selected && <div className="absolute top-1.5 left-1.5 bg-forest-dark text-cream w-8 h-8 md:w-6 md:h-6 rounded-full flex items-center justify-center shadow" aria-hidden="true"><Check className="w-5 h-5 md:w-4 md:h-4" /></div>}
      {selected && order !== null && <div className="absolute top-1.5 right-1.5 bg-gold text-forest-dark w-8 h-8 md:w-6 md:h-6 rounded-full flex items-center justify-center text-sm md:text-xs font-bold">{order}</div>}
    </button>
    <div className="mt-1 truncate text-xs text-forest-dark/60" title={photo.label}>{photo.label}</div>
  </div>
);

const TierEditor = ({ tier, onChange, onAddStandardLines, onRemove, index, eventType }: { eventType: string; tier: Tier; onChange: (p: Partial<Tier>) => void; onAddStandardLines: (lines: string[]) => void; onRemove: () => void; index: number }) => {
  const [open, setOpen] = useState(true);
  const standardLines = standardLinesForEventType(eventType);
  const inputCls = "w-full min-h-[44px] border border-forest-dark/20 px-3 py-2 bg-white text-base";
  const labelCls = "block text-xs uppercase tracking-wider text-forest-dark/60 mb-1";

  const updateItem = (i: number, val: string) => {
    const items = [...tier.items]; items[i] = val; onChange({ items });
  };
  const addItem = () => onChange({ items: [...tier.items, ""] });
  const removeItem = (i: number) => onChange({ items: tier.items.filter((_, j) => j !== i) });
  const moveItem = (i: number, dir: -1 | 1) => {
    const items = [...tier.items];
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    onChange({ items });
  };


  return (
    <div className="border border-forest-dark/15 mb-3">
      <div className="flex items-center justify-between p-3 bg-cream/40">
        <button onClick={() => setOpen(!open)} className="flex items-center gap-2 text-sm font-medium text-forest-dark">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          Tier {index + 1}: {tier.name} {tier.recommended && <span className="text-xs text-gold ml-2">★ Recommended</span>}
        </button>
        <button onClick={onRemove} className="text-red-600 hover:bg-red-50 p-1"><Trash2 className="w-4 h-4" /></button>
      </div>
      {open && (
        <div className="p-4 grid md:grid-cols-2 gap-4">
          <div className="md:col-span-2"><label className={labelCls}>Name</label><ExpandableField multiline={false} label="Package name" className={inputCls} value={tier.name} onChange={(v) => onChange({ name: v })} /></div>
          <div className="md:col-span-2"><label className={labelCls}>Tagline</label><ExpandableField multiline={false} label="Package tagline" className={inputCls} value={tier.tagline} onChange={(v) => onChange({ tagline: v })} /></div>
          <div><label className={labelCls}>Price (display)</label><input className={inputCls} placeholder="$3,500" value={tier.price} onChange={(e) => onChange({ price: e.target.value })} /></div>
          <div><label className={labelCls}>CTA label</label><input className={inputCls} value={tier.cta} onChange={(e) => onChange({ cta: e.target.value })} /></div>
          <div className="md:col-span-2">
            <label className="flex items-center gap-2 text-sm text-forest-dark">
              <input type="checkbox" checked={!!tier.recommended} onChange={(e) => onChange({ recommended: e.target.checked })} />
              Mark as Recommended (highlighted gold)
            </label>
          </div>
          <div className="md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className={labelCls}>What's included</label>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <StandardLinePicker lines={standardLines} onAdd={onAddStandardLines} />
                <button onClick={addItem} className="min-h-[44px] px-2 text-xs text-forest-dark/70 hover:text-forest-dark flex items-center gap-1"><Plus className="w-3 h-3" /> Add line</button>
              </div>
            </div>
            {tier.items.map((it, i) => (
              <div key={i} className="flex flex-wrap sm:flex-nowrap gap-2 mb-3 sm:mb-2 items-center">
                <div className="basis-full sm:basis-auto sm:flex-1 min-w-0"><input className={inputCls} value={it} onChange={(e) => updateItem(i, e.target.value)} /></div>
                <button onClick={() => moveItem(i, -1)} disabled={i === 0} title="Move up" className="p-1.5 min-h-[44px] min-w-[44px] flex items-center justify-center border border-forest-dark/15 text-forest-dark hover:bg-cream disabled:opacity-30 disabled:cursor-not-allowed"><ArrowUp className="w-4 h-4" /></button>
                <button onClick={() => moveItem(i, 1)} disabled={i === tier.items.length - 1} title="Move down" className="p-1.5 min-h-[44px] min-w-[44px] flex items-center justify-center border border-forest-dark/15 text-forest-dark hover:bg-cream disabled:opacity-30 disabled:cursor-not-allowed"><ArrowDown className="w-4 h-4" /></button>
                <button onClick={() => removeItem(i)} title="Remove" className="text-red-600 hover:bg-red-50 px-2 min-h-[44px] min-w-[44px] flex items-center justify-center"><X className="w-4 h-4" /></button>
              </div>
            ))}

          </div>
        </div>
      )}
    </div>
  );
};

const AdminProposalsPage = () => (
  <AdminGate>
    <ClientFileProvider>
      <AdminProposals />
    </ClientFileProvider>
  </AdminGate>
);

export default AdminProposalsPage;
