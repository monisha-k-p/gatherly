import { useState } from "react";
import { CheckCircle2, QrCode, ShieldAlert } from "lucide-react";
import { bookingsApi } from "../api/endpoints";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import type { TicketVerification } from "../types";
import { extractErrorMessage, formatEventDate } from "../utils/format";

function parseReferenceAndSig(raw: string): { ref: string; sig?: string } {
  const trimmed = raw.trim();
  if (trimmed.startsWith("GATHERLY|")) {
    const parts = Object.fromEntries(
      trimmed
        .split("|")
        .slice(1)
        .map((pair) => pair.split("="))
    );
    return {
      ref: (parts.ref || "").trim().toUpperCase(),
      sig: parts.sig?.trim(),
    };
  }
  return { ref: trimmed.toUpperCase() };
}

export function AdminVerifyTicketPage() {
  const [referenceInput, setReferenceInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TicketVerification | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const { ref, sig } = parseReferenceAndSig(referenceInput);
    if (!ref) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await bookingsApi.verify(ref, sig);
      setResult(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Verification failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0F172A]">
          Verify Digital Ticket
        </h1>
        <p className="text-sm text-[#64748B]">
          Enter a booking reference (e.g. GTH-A1B2C3D4) or paste a scanned QR
          payload to validate admission.
        </p>
      </div>

      <form
        onSubmit={handleVerify}
        className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-4"
      >
        <Input
          label="Booking Reference"
          value={referenceInput}
          onChange={(e) => setReferenceInput(e.target.value)}
          placeholder="GTH-A1B2C3D4 or GATHERLY|ref=...|sig=..."
          required
        />
        <Button type="submit" loading={loading}>
          <QrCode className="h-4 w-4" />
          Verify Ticket
        </Button>
      </form>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 flex items-start gap-3 text-red-900">
          <ShieldAlert className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">Invalid Reference</p>
            <p className="text-sm">{error}</p>
          </div>
        </div>
      )}

      {result && (
        <div
          className={`rounded-2xl border p-6 space-y-4 ${
            result.valid
              ? "bg-emerald-50 border-emerald-200 text-emerald-950"
              : "bg-red-50 border-red-200 text-red-950"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {result.valid ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              ) : (
                <ShieldAlert className="h-6 w-6 text-red-600" />
              )}
              <div>
                <p className="text-lg font-extrabold">
                  {result.valid ? "VALID FOR ENTRY" : "INVALID / VOID TICKET"}
                </p>
                <p className="text-sm">{result.message}</p>
              </div>
            </div>
            <Badge variant={result.valid ? "success" : "danger"}>
              {result.status.toUpperCase()}
            </Badge>
          </div>

          {result.event_name && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-black/10 text-sm">
              <div>
                <span className="text-xs opacity-75 block">Event</span>
                <strong className="font-bold">{result.event_name}</strong>
              </div>
              <div>
                <span className="text-xs opacity-75 block">Attendee</span>
                <strong className="font-bold">{result.holder_name}</strong>
              </div>
              <div>
                <span className="text-xs opacity-75 block">Tickets</span>
                <strong className="font-bold">{result.tickets_count}</strong>
              </div>
              {result.event_datetime && (
                <div>
                  <span className="text-xs opacity-75 block">Date</span>
                  <strong className="font-bold">
                    {formatEventDate(result.event_datetime)}
                  </strong>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
