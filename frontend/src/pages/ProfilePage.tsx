import { useState } from "react";
import { CheckCircle2, Mail, Shield } from "lucide-react";
import { authApi } from "../api/endpoints";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractErrorMessage, formatShortDate } from "../utils/format";

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [saving, setSaving] = useState(false);
  const [verifyToken, setVerifyToken] = useState("");
  const [verifying, setVerifying] = useState(false);

  if (!user) return null;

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

  const handleResendVerification = async () => {
    try {
      const res = await authApi.resendVerification();
      showToast(res.message, "info");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    try {
      const updated = await authApi.verifyEmail(verifyToken);
      setUser(updated);
      setVerifyToken("");
      showToast("Email address verified!", "success");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0F172A]">
          Account &amp; Profile
        </h1>
        <p className="text-sm text-[#64748B]">
          Manage your personal details, role permissions, and verification status.
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <p className="text-lg font-bold text-[#0F172A]">{user.full_name}</p>
            <p className="text-sm text-[#64748B]">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={user.role === "admin" ? "brand" : "neutral"}>
              <Shield className="h-3.5 w-3.5" />
              {user.role.toUpperCase()}
            </Badge>
            <Badge variant={user.is_verified ? "success" : "warning"}>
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

      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Mail className="h-5 w-5 text-[#4F46E5]" />
          <h2 className="text-base font-bold text-[#0F172A]">
            Email Verification
          </h2>
        </div>

        {user.is_verified ? (
          <p className="flex items-center gap-2 text-sm text-emerald-700 font-medium">
            <CheckCircle2 className="h-4 w-4" />
            Your email address has been verified.
          </p>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-[#64748B]">
              Request a verification token and enter it below to verify your email.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleResendVerification}
            >
              Send verification token
            </Button>
            <form onSubmit={handleVerifyEmail} className="flex gap-3 items-end">
              <div className="flex-1">
                <Input
                  label="Verification Token"
                  value={verifyToken}
                  onChange={(e) => setVerifyToken(e.target.value)}
                  placeholder="Paste verification token"
                />
              </div>
              <Button type="submit" loading={verifying}>
                Verify
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
