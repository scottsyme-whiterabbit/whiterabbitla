import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useClientFile } from "@/components/admin/ClientFileContext";
import type { ClientTarget } from "@/components/admin/ClientContextPanel";
import { getAdminPassword } from "@/lib/adminAuth";
import { Phone, Check, RefreshCw, ChevronDown, ChevronUp, PenLine } from "lucide-react";
import { callPersonalReply, PERSONAL_REPLY_SENT_EVENT } from "@/components/admin/PersonalReplyHelper";

interface UnansweredRow { deal_id: string; contact_name: string | null; contact_email: string; event_date: string | null; location: string | null; days_waiting: number; }
interface NeedsReplyRow { deal_id: string; name: string | null; email: string; event_type: string | null; location: string | null; created_at: string; }
const DISMISS_REASONS = ["Junk", "Kids show", "Wrong fit", "Handled elsewhere"];

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

interface CallRow { id: string; name: string | null; email: string; phone: string | null; event_type: string | null; date: string | null; message: string | null; created_at: string; }
interface WaitRow { id: string; slug: string; first_name: string; last_name: string; recipient_email?: string | null; deal_id?: string | null; event_type: string; event_date: string; sent_at: string; hold_until: string | null; followup_step: number; followup_paused: boolean; }
interface MoneyRow { id: string; client_name: string | null; client_email?: string | null; deal_id?: string | null; total_cents: number; amount_paid_cents: number; status: string; event_date: string | null; created_at: string; }
interface DealRow { id: string; contact_name: string | null; contact_email: string; event_type: string | null; event_date: string; location: string | null; }

const ago = (iso: string) => {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.max(mins, 1)} minute${mins === 1 ? "" : "s"} ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
};
const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
const fmtDay = (ymd: string) => {
  const d = new Date(`${ymd}T12:00:00`);
  if (isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
};
const money = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

const Block = ({ title, count, loud, empty, children }: { title: string; count: number; loud?: boolean; empty: string; children: React.ReactNode }) => (
  <section className={`border ${loud ? "border-accent bg-accent/5" : "border-border"} p-4 md:p-5`}>
    <h2 className={`font-sans uppercase tracking-[0.2em] mb-3 flex items-center gap-2 ${loud ? "text-accent text-base" : "text-foreground text-sm"}`}>
      {title}
      <span className={`inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-full text-xs ${count > 0 && loud ? "bg-accent text-accent-foreground" : "bg-muted/40 text-muted-foreground"}`}>{count}</span>
    </h2>
    {count === 0 ? <p className="font-sans text-sm text-muted-foreground">{empty}</p> : <div className="space-y-3">{children}</div>}
  </section>
);

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

const TodayTab = ({ storedPassword }: { storedPassword: string; onOpenMoney?: () => void }) => {
  const openClient = useClientFile();
  const rowProps = (t: ClientTarget) => ({
    role: "button" as const,
    tabIndex: 0,
    onClick: () => openClient?.(t),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openClient?.(t); } },
  });
  const [loading, setLoading] = useState(true);
  const [call, setCall] = useState<CallRow[]>([]);
  const [waiting, setWaiting] = useState<WaitRow[]>([]);
  const [owed, setOwed] = useState<MoneyRow[]>([]);
  const [upcoming, setUpcoming] = useState<DealRow[]>([]);
  const [pastShows, setPastShows] = useState<DealRow[]>([]);
  const [today, setToday] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [undo, setUndo] = useState<CallRow | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const api = useCallback(async (action: string, payload: Record<string, unknown> = {}) => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/newsletter-admin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
      body: JSON.stringify({ action, adminPassword: storedPassword || getAdminPassword(), ...payload }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || "Request failed");
    return j;
  }, [storedPassword]);

  const [unanswered, setUnanswered] = useState<UnansweredRow[]>([]);
  const [needsReply, setNeedsReply] = useState<NeedsReplyRow[]>([]);
  const loadNeedsReply = useCallback(() => {
    callPersonalReply("list").then((j) => setNeedsReply(j.items || [])).catch(() => {});
  }, []);
  useEffect(() => {
    const onSent = (e: Event) => {
      const id = (e as CustomEvent<{ dealId?: string }>).detail?.dealId;
      if (id) setNeedsReply((s) => s.filter((r) => r.deal_id !== id));
      loadNeedsReply();
    };
    window.addEventListener(PERSONAL_REPLY_SENT_EVENT, onSent);
    return () => window.removeEventListener(PERSONAL_REPLY_SENT_EVENT, onSent);
  }, [loadNeedsReply]);
  const [dismissing, setDismissing] = useState<UnansweredRow | null>(null);
  const [reason, setReason] = useState("");
  const [dismissBusy, setDismissBusy] = useState(false);

  const unansweredApi = useCallback(async (action: string, payload: Record<string, unknown> = {}) => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/unanswered-inquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
      body: JSON.stringify({ action, adminPassword: storedPassword || getAdminPassword(), ...payload }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || "Request failed");
    return j;
  }, [storedPassword]);

  const confirmDismiss = async () => {
    const row = dismissing; const r = reason.trim();
    if (!row || !r) return;
    setDismissBusy(true);
    try {
      await unansweredApi("dismiss", { deal_id: row.deal_id, reason: r.slice(0, 200) });
      setUnanswered((s) => s.filter((x) => x.deal_id !== row.deal_id));
      setDismissing(null); setReason("");
    } catch (e) { toast.error((e as Error).message); }
    setDismissBusy(false);
  };

  const load = useCallback(async () => {
    setLoading(true);
    unansweredApi("list").then((j) => setUnanswered(j.waiting || [])).catch(() => {});
    loadNeedsReply();
    try {
      const j = await api("get_today");
      setCall(j.call || []); setWaiting(j.waiting || []); setOwed(j.money || []); setUpcoming(j.upcoming || []); setToday(j.today || "");
      setPastShows(j.past_shows || []);
    } catch (e) { toast.error((e as Error).message); }
    setLoading(false);
  }, [api, unansweredApi, loadNeedsReply]);

  useEffect(() => { load(); }, [load]);
  // The first request can race the saved sign-in being restored; reload once it is.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evt) => { if (evt === "INITIAL_SESSION" || evt === "SIGNED_IN") load(); });
    return () => data.subscription.unsubscribe();
  }, [load]);
  useEffect(() => () => { if (undoTimer.current) clearTimeout(undoTimer.current); }, []);

  const markCalled = async (row: CallRow) => {
    setCall((s) => s.filter((r) => r.id !== row.id));
    try {
      await api("mark_called", { id: row.id });
      setUndo(row);
      if (undoTimer.current) clearTimeout(undoTimer.current);
      undoTimer.current = setTimeout(() => setUndo(null), 10000);
    } catch (e) {
      toast.error((e as Error).message);
      setCall((s) => [row, ...s].sort((a, b) => b.created_at.localeCompare(a.created_at)));
    }
  };

  const undoCalled = async () => {
    const row = undo; if (!row) return;
    setUndo(null);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    try {
      await api("mark_called", { id: row.id, undo: true });
      setCall((s) => [row, ...s].sort((a, b) => b.created_at.localeCompare(a.created_at)));
    } catch (e) { toast.error((e as Error).message); }
  };

  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const followLabel = (p: WaitRow) => p.followup_paused ? "Paused" : p.followup_step >= 3 ? "Follow-up complete" : `Follow-up ${p.followup_step} of 3`;

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl text-foreground">Today</h2>
        <button onClick={load} disabled={loading} aria-label="Refresh" className="min-h-[44px] min-w-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground">
          <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {unanswered.length > 0 && (
        <section className="border-2 border-destructive bg-destructive/10 p-4 md:p-5">
          <h2 className="font-sans uppercase tracking-[0.2em] mb-3 flex items-center gap-2 text-destructive text-base">
            Waiting on you
            <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-full text-xs bg-destructive text-destructive-foreground">{unanswered.length}</span>
          </h2>
          <div className="space-y-3">
            {unanswered.map((u) => (
              <div key={u.deal_id} {...rowProps({ email: u.contact_email, name: u.contact_name, dealId: u.deal_id, folder: null })} className="border border-destructive/40 bg-background p-4 cursor-pointer hover:border-destructive transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-sans text-base text-foreground">{u.contact_name || u.contact_email}</p>
                    <p className="font-sans text-xs text-muted-foreground mt-0.5">{[u.event_date, u.location].filter(Boolean).join(" · ") || "No event details"}</p>
                    <p className="font-sans text-xs text-destructive mt-1">Waiting {plural(u.days_waiting, "day")}</p>
                  </div>
                  <button onClick={(e) => { e.stopPropagation(); setDismissing(u); setReason(""); }} onKeyDown={stop} className="shrink-0 border border-border text-muted-foreground hover:text-foreground min-h-[44px] px-3 font-sans text-xs tracking-wider uppercase">
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {(() => {
        // People already in "Waiting on you" are not listed twice.
        const waitingIds = new Set(unanswered.map((u) => u.deal_id));
        const rows = needsReply.filter((r) => !waitingIds.has(r.deal_id));
        if (!rows.length) return null;
        return (
          <section className="border border-accent bg-accent/5 p-4 md:p-5">
            <h2 className="font-sans uppercase tracking-[0.2em] mb-1 flex items-center gap-2 text-accent text-base">
              Needs your reply
              <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-full text-xs bg-accent text-accent-foreground">{rows.length}</span>
            </h2>
            <p className="font-sans text-xs text-muted-foreground mb-3">New inquiries with no personal email from you yet. The automatic replies do not count.</p>
            <div className="space-y-3">
              {rows.map((r) => (
                <div key={r.deal_id} {...rowProps({ email: r.email, name: r.name, dealId: r.deal_id, folder: "reply" })} className="border border-border bg-background p-4 cursor-pointer hover:border-accent transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-sans text-base text-foreground break-words">{r.name || r.email}</p>
                      <p className="font-sans text-xs text-muted-foreground mt-0.5 break-words">
                        {[r.event_type?.split("(")[0].trim(), r.location].filter(Boolean).join(" · ") || "No event details"} · {ago(r.created_at)}
                      </p>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1.5 border border-accent text-accent min-h-[44px] px-3 font-sans text-xs tracking-wider uppercase">
                      <PenLine size={13} /> Reply
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })()}

      {dismissing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-background/80 p-4" onClick={() => !dismissBusy && setDismissing(null)}>
          <div className="w-full max-w-sm border border-border bg-background p-5 space-y-4" onClick={stop}>
            <p className="font-sans text-sm text-foreground">Why does {dismissing.contact_name || dismissing.contact_email} not need a reply?</p>
            <div className="flex flex-wrap gap-2">
              {DISMISS_REASONS.map((r) => (
                <button key={r} onClick={() => setReason(r)} className={`min-h-[40px] px-3 border font-sans text-xs ${reason === r ? "border-accent text-accent" : "border-border text-muted-foreground"}`}>{r}</button>
              ))}
            </div>
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="Or type a short reason" className="w-full border border-border bg-background px-3 min-h-[44px] font-sans text-sm text-foreground" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setDismissing(null)} disabled={dismissBusy} className="min-h-[44px] px-4 font-sans text-xs uppercase tracking-wider text-muted-foreground">Cancel</button>
              <button onClick={confirmDismiss} disabled={dismissBusy || !reason.trim()} className="min-h-[44px] px-4 bg-accent text-accent-foreground font-sans text-xs uppercase tracking-wider disabled:opacity-50">Dismiss</button>
            </div>
          </div>
        </div>
      )}

      {undo && (
        <div className="flex items-center justify-between gap-3 border border-border bg-muted/20 px-4 py-3">
          <span className="font-sans text-sm text-foreground">Marked {undo.name || undo.email} as called.</span>
          <button onClick={undoCalled} className="font-sans text-xs tracking-[0.15em] uppercase text-accent min-h-[44px] px-3">Undo</button>
        </div>
      )}

      <Block title="Call these" count={call.length} loud empty="Nobody waiting on a call.">
        {call.map((r) => (
          <div key={r.id} {...rowProps({ email: r.email, name: r.name, folder: null })} className="border border-border bg-background p-4 cursor-pointer hover:border-accent transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
              <div className="min-w-0">
                <p className="font-sans text-base text-foreground">{r.name || r.email}</p>
                <p className="font-sans text-xs text-muted-foreground mt-0.5">
                  {[r.event_type, r.date].filter(Boolean).join(" · ") || "No event details"} · {ago(r.created_at)}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3" onClick={stop} onKeyDown={stop}>
              {r.phone ? (
                <a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`} className="flex items-center justify-center gap-2 bg-accent text-accent-foreground min-h-[48px] px-3 font-sans text-sm">
                  <Phone size={16} /> {r.phone}
                </a>
              ) : (
                <a href={`mailto:${r.email}`} className="flex items-center justify-center border border-border text-muted-foreground min-h-[48px] px-3 font-sans text-xs truncate">No phone · email</a>
              )}
              <button onClick={() => markCalled(r)} className="flex items-center justify-center gap-2 border border-accent text-accent min-h-[48px] px-3 font-sans text-sm tracking-wider uppercase">
                <Check size={16} /> Mark called
              </button>
            </div>
            {r.message && (
              <div className="mt-2" onClick={stop} onKeyDown={stop}>
                <button onClick={() => toggle(r.id)} className="flex items-center gap-1 font-sans text-xs text-muted-foreground hover:text-foreground min-h-[40px]">
                  {open.has(r.id) ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Read what they wrote
                </button>
                {open.has(r.id) && <p className="font-sans text-sm text-foreground whitespace-pre-wrap break-words">{r.message}</p>}
              </div>
            )}
          </div>
        ))}
      </Block>

      <Block title="Waiting on them" count={waiting.length} empty="No unsigned proposals out.">
        {waiting.map((p) => {
          const expired = p.hold_until && today && p.hold_until < today;
          return (
            <div key={p.id} {...rowProps({ email: p.recipient_email || "", name: `${p.first_name} ${p.last_name}`, dealId: p.deal_id, folder: "proposal" })} className="border border-border p-4 hover:border-accent transition-colors min-h-[48px] cursor-pointer">
              <p className="font-sans text-base text-foreground">{p.first_name} {p.last_name}</p>
              <p className="font-sans text-xs text-muted-foreground mt-0.5">{[p.event_type, p.event_date].filter(Boolean).join(" · ")}</p>
              <p className="font-sans text-xs mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                <span className="text-muted-foreground">Sent {plural(daysSince(p.sent_at), "day")} ago</span>
                <span className="text-muted-foreground">{followLabel(p)}</span>
                {p.hold_until && (expired
                  ? <span className="text-destructive/70">Hold expired</span>
                  : <span className="text-foreground">Hold expires {fmtDay(p.hold_until)}</span>)}
              </p>
            </div>
          );
        })}
      </Block>

      <Block title="Money out" count={owed.length} empty="Nothing outstanding.">
        {owed.map((i) => (
          <div key={i.id} {...rowProps({ email: i.client_email || "", name: i.client_name, dealId: i.deal_id, folder: "payments" })} className="w-full text-left block border border-border p-4 hover:border-accent transition-colors cursor-pointer">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-sans text-base text-foreground truncate">{i.client_name || "Unnamed client"}</p>
              <p className="font-sans text-base text-accent whitespace-nowrap">{money(Math.max(0, i.total_cents - i.amount_paid_cents))}</p>
            </div>
            <p className="font-sans text-xs text-muted-foreground mt-1">
              {i.status === "deposit_paid" ? "Deposit paid, balance due" : "Nothing paid yet"}
              {i.event_date ? ` · Event ${fmtDay(i.event_date)}` : ""} · Invoiced {plural(daysSince(i.created_at), "day")} ago
            </p>
          </div>
        ))}
      </Block>

      {pastShows.length > 0 && (
        <Block title="Past shows to mark complete" count={pastShows.length} empty="">
          <p className="font-sans text-xs text-muted-foreground mb-3">These shows have passed but are still marked booked. Mark each one complete so the thank-you emails can start.</p>
          {pastShows.map((d) => (
            <div key={d.id} {...rowProps({ email: d.contact_email, name: d.contact_name, dealId: d.id, folder: null })} className="border border-border p-4 cursor-pointer hover:border-accent transition-colors">
              <p className="font-sans text-base text-foreground">{d.contact_name || d.contact_email}</p>
              <p className="font-sans text-xs text-muted-foreground mt-0.5">
                {fmtDay(d.event_date)}{d.location ? ` · ${d.location}` : ""}
              </p>
            </div>
          ))}
        </Block>
      )}

      <Block title="Coming up" count={upcoming.length} empty="Nothing in the next two weeks.">
        {upcoming.map((d) => (
          <div key={d.id} {...rowProps({ email: d.contact_email, name: d.contact_name, dealId: d.id, folder: null })} className="border border-border p-4 cursor-pointer hover:border-accent transition-colors">
            <p className="font-sans text-base text-foreground">{d.contact_name || d.contact_email}</p>
            <p className="font-sans text-xs text-muted-foreground mt-0.5">
              {fmtDay(d.event_date)}{d.event_type ? ` · ${d.event_type}` : ""}{d.location ? ` · ${d.location}` : ""}
            </p>
          </div>
        ))}
      </Block>
    </div>
  );
};

export default TodayTab;
