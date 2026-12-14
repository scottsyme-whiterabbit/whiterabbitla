import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { normalizeBookingPayment, type BookingPayment } from "@/lib/manualBooking";

type BookingDeal = { id?: string; stage?: string; deal_value?: number | null };
/** The payment Scott logged plus his written reason for booking without a signed agreement and paid deposit. */
export type BookingChoice = BookingPayment & { override_reason?: string };
const OVERRIDE_REASON_MAX = 240;
const REFUSAL_CODE = "booking_requires_override";
type AdminCall = (action: string, payload?: Record<string, unknown>) => Promise<any>;

/** Cancel resolves null before the caller saves a stage or outreach change. */
export function useBookingPayment(callAdmin: AdminCall) {
  const [open, setOpen] = useState(false);
  const [total, setTotal] = useState(0);
  const [mode, setMode] = useState<BookingPayment["mode"]>("log_only");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<NonNullable<BookingPayment["method"]>>("other");
  const [emails, setEmails] = useState(false);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  // Reason only: the payment is already on an invoice, or this is a retry after the server refused.
  const [reasonOnly, setReasonOnly] = useState(false);
  const resolver = useRef<((value: BookingChoice | null) => void) | null>(null);
  const finish = (value: BookingChoice | null) => {
    resolver.current?.(value);
    resolver.current = null;
    setOpen(false);
  };
  useEffect(() => () => { resolver.current?.(null); }, []);
  const openModal = (dealTotal: number, onlyReason: boolean): Promise<BookingChoice | null> => {
    setTotal(dealTotal);
    setMode("log_only"); setAmount(""); setMethod("other"); setEmails(false); setError(""); setReason("");
    setReasonOnly(onlyReason);
    return new Promise(resolve => {
      resolver.current?.(null);
      resolver.current = resolve;
      setOpen(true);
    });
  };
  const requestBookingPayment = async (deal: BookingDeal): Promise<BookingChoice | null> => {
    if (deal.stage === "booked") return { mode: "log_only" };
    let paymentOnFile = false;
    if (deal.id) {
      const context = await callAdmin("get_booking_payment_context", { dealId: deal.id });
      // Signed with a paid deposit books without an override.
      if (context.signed_and_paid) return { mode: "log_only" };
      paymentOnFile = !!(context.has_signed_agreement || context.has_active_invoice);
    }
    return openModal(deal.deal_value ?? 0, paymentOnFile);
  };
  /**
   * Runs a stage save. If the server refuses it for lack of a signed agreement
   * and paid deposit, asks Scott for a reason and retries once with it.
   * Resolves null when he cancels.
   */
  const withBookingOverride = async <T,>(payment: BookingChoice | null | undefined, run: (extra: { override_reason?: string }) => Promise<T>): Promise<T | null> => {
    try {
      return await run(payment?.override_reason ? { override_reason: payment.override_reason } : {});
    } catch (e) {
      if ((e as { code?: string })?.code !== REFUSAL_CODE) throw e;
      toast.error(e instanceof Error ? e.message : "This needs your override reason.");
      const choice = await openModal(0, true);
      if (!choice?.override_reason) return null;
      return await run({ override_reason: choice.override_reason });
    }
  };
  const confirm = () => {
    const override_reason = reason.trim();
    if (!override_reason) { setError("Write a short reason for this override."); return; }
    if (reasonOnly) { finish({ mode: "log_only", override_reason }); return; }
    try {
      const payment = normalizeBookingPayment({ mode, amount_paid: amount.trim() ? Math.round(Number(amount) * 100) : null, method, send_client_emails: emails }, total);
      finish({ ...payment, override_reason });
    } catch (e) { setError(e instanceof Error ? e.message : "Check the payment details."); }
  };
  const bookingModal = <Dialog open={open} onOpenChange={next => { if (!next) finish(null); }}>
    <DialogContent className="w-[calc(100%-2rem)] max-w-sm max-h-[85dvh] overflow-y-auto overscroll-contain bg-background border-border">
      <DialogHeader><DialogTitle className="font-serif">{reasonOnly ? "Override reason" : "How was this booked?"}</DialogTitle></DialogHeader>
      <div className="space-y-4 font-sans">
        <p className="text-sm text-muted-foreground">This deal has no signed agreement with a paid deposit on file. Saving it here is your override.</p>
        {!reasonOnly && <Select value={mode} onValueChange={value => { const next = value as BookingPayment["mode"]; setMode(next); setAmount(next === "paid" && total > 0 ? String(total / 100) : ""); setError(""); if (next === "log_only") setEmails(false); }}>
          <SelectTrigger aria-label="Booking payment" className="min-h-11 text-base"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="paid" className="min-h-11">Paid in full</SelectItem><SelectItem value="deposit" className="min-h-11">Deposit paid</SelectItem><SelectItem value="unpaid" className="min-h-11">Not paid yet</SelectItem><SelectItem value="log_only" className="min-h-11">Just log it</SelectItem></SelectContent>
        </Select>}
        {!reasonOnly && (mode === "paid" || mode === "deposit") && <label className="block text-sm text-muted-foreground">Amount paid ($)<Input type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} className="mt-1 min-h-12 text-base" /></label>}
        {!reasonOnly && mode !== "log_only" && <>
          <Select value={method} onValueChange={value => setMethod(value as NonNullable<BookingPayment["method"]>)}>
            <SelectTrigger aria-label="Payment method" className="min-h-11 text-base"><SelectValue /></SelectTrigger>
            <SelectContent>{["venmo", "check", "cash", "zelle", "stripe", "other"].map(value => <SelectItem key={value} value={value} className="min-h-11">{value.charAt(0).toUpperCase() + value.slice(1)}</SelectItem>)}</SelectContent>
          </Select>
          <label className="flex items-start gap-3 text-sm text-foreground min-h-12"><Checkbox checked={emails} onCheckedChange={value => setEmails(value === true)} className="mt-1" />Send pre-event and balance emails to client</label>
        </>}
        <label className="block text-sm text-muted-foreground">Reason (required)
          <textarea value={reason} onChange={e => { setReason(e.target.value); setError(""); }} maxLength={OVERRIDE_REASON_MAX} rows={3} aria-label="Override reason" className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring" />
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2"><Button variant="outline" className="min-h-11" onClick={() => finish(null)}>Cancel</Button><Button className="min-h-11" onClick={confirm}>Confirm</Button></div>
      </div>
    </DialogContent>
  </Dialog>;
  return { requestBookingPayment, withBookingOverride, bookingModal };
}