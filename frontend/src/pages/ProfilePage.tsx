import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Mail,
  Send,
  Shield,
} from "lucide-react";
import { authApi } from "../api/endpoints";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  extractErrorMessage,
  formatShortDate,
  maskEmail,
} from "../utils/format";

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [saving, setSaving] = useState(false);

  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSentOnce, setEmailSentOnce] = useState(false);
  const [maskedTarget, setMaskedTarget] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const [verifyToken, setVerifyToken] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (user?.full_name) {
      setFullName(user.full_name);
    }
  }, [user?.full_name]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (!user) return null;

  const displayMaskedEmail = maskedTarget || maskEmail(user.email);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await authApi.updateMe(fullName);
      setUser(updated);
      showToast("Profile updated", "success");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSendVerification = async () => {
    if (cooldown > 0 || sendingEmail || user.is_verified) return;
    setSendingEmail(true);
    setVerifyFeedback(null);
    try {
      const res = await authApi.resendVerification();
      setEmailSentOnce(true);
      setMaskedTarget(res.masked_email);
      setCooldown(res.cooldown_seconds || 60);
      showToast(res.message || "Verification email sent successfully!", "success");
    } catch (err) {
      const msg = extractErrorMessage(err, "Unable to send verification email");
      showToast(msg, "error");
      setVerifyFeedback({ type: "error", text: msg });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = verifyToken.trim();
    if (!cleaned) {
      setVerifyFeedback({
        type: "error",
        text: "Please enter the verification token from your email.",
      });
      return;
    }
    setVerifying(true);
    setVerifyFeedback(null);
    try {
      const updated = await authApi.verifyEmail(cleaned);
      setUser(updated);
      setVerifyToken("");
      setCooldown(0);
      setVerifyFeedback({
        type: "success",
        text: "Email verified successfully! Your account is now verified.",
      });
      showToast("Email address verified!", "success");
    } catch (err) {
      const msg = extractErrorMessage(
        err,
        "Invalid or expired verification token"
      );
      setVerifyFeedback({ type: "error", text: msg });
      showToast(msg, "error");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#172033]">
          Account &amp; Profile
        </h1>
        <p className="text-sm text-[#64748B]">
          Manage your personal details, role permissions, and email verification.
        </p>
      </div>

      {/* Account Summary Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-[#4338CA] font-extrabold text-lg flex items-center justify-center">
              {user.full_name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="text-lg font-bold text-[#172033]">
                {user.full_name}
              </p>
              <p className="text-sm text-[#64748B]">{user.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={user.role === "admin" ? "violet" : "neutral"}>
              <Shield className="h-3.5 w-3.5" />
              {user.role.toUpperCase()}
            </Badge>
            <Badge variant={user.is_verified ? "success" : "warning"}>
              {user.is_verified ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              {user.is_verified ? "Verified" : "Unverified"}
            </Badge>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <Input
            label="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Member since {formatShortDate(user.created_at)}</span>
            <Button type="submit" loading={saving}>
              Save Changes
            </Button>
          </div>
        </form>
      </div>

      {/* Interactive Email Verification Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                user.is_verified
                  ? "bg-emerald-50 text-[#16A34A]"
                  : "bg-indigo-50 text-[#4338CA]"
              }`}
            >
              {user.is_verified ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <Mail className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172033]">
                Email Verification
              </h2>
              <p className="text-xs text-[#64748B]">
                Registered email:{" "}
                <span className="font-mono font-semibold text-[#172033]">
                  {displayMaskedEmail}
                </span>
              </p>
            </div>
          </div>

          <Badge variant={user.is_verified ? "success" : "warning"}>
            {user.is_verified ? "Verified Account" : "Action Required"}
          </Badge>
        </div>

        {user.is_verified ? (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3 text-emerald-900"
          >
            <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0" />
            <div>
              <p className="text-sm font-bold">
                Your email address has been verified.
              </p>
              <p className="text-xs text-emerald-800">
                Booking confirmations and digital ticket alerts will be delivered
                to {displayMaskedEmail}.
              </p>
            </div>
          </motion.div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#172033]">
                  Send a verification token to {displayMaskedEmail}
                </p>
                <p className="text-xs text-[#64748B]">
                  {cooldown > 0
                    ? `Resend available in ${cooldown}s`
                    : "Tokens expire after 30 minutes and can be used once."}
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="md"
                loading={sendingEmail}
                disabled={cooldown > 0 || sendingEmail}
                onClick={handleSendVerification}
                className="shrink-0"
              >
                <Send className="h-4 w-4" />
                {sendingEmail
                  ? "Sending..."
                  : emailSentOnce
                  ? "Resend Verification Email"
                  : "Send Verification Email"}
              </Button>
            </div>

            {verifyFeedback && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                role="alert"
                className={`rounded-xl border p-3.5 flex items-center gap-2.5 text-sm ${
                  verifyFeedback.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-red-50 border-red-200 text-[#DC2626]"
                }`}
              >
                {verifyFeedback.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-[#DC2626] shrink-0" />
                )}
                <span>{verifyFeedback.text}</span>
              </motion.div>
            )}

            <form
              onSubmit={handleVerifyEmail}
              className="flex flex-col sm:flex-row gap-3 sm:items-end"
            >
              <div className="flex-1">
                <Input
                  label="Verification Token"
                  value={verifyToken}
                  onChange={(e) => setVerifyToken(e.target.value)}
                  placeholder="Paste the verification token from your email"
                />
              </div>
              <Button type="submit" loading={verifying} className="shrink-0">
                Verify Email
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
