import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { authApi } from "../api/endpoints";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { useToast } from "../context/ToastContext";
import { extractErrorMessage } from "../utils/format";

const schema = z.object({
  token: z.string().min(16, "Please enter a valid reset token"),
  new_password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Must contain an uppercase letter")
    .regex(/[a-z]/, "Must contain a lowercase letter")
    .regex(/\d/, "Must contain a number"),
});

export function ResetPasswordPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: z.infer<typeof schema>) => {
    try {
      await authApi.resetPassword(values.token, values.new_password);
      showToast("Password updated. Please sign in.", "success");
      navigate("/login");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-7 shadow-sm space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">
            Choose a new password
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Paste your one-time reset token and choose a strong new password.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Reset Token"
            placeholder="Paste reset token"
            error={errors.token?.message}
            {...register("token")}
          />
          <Input
            label="New Password"
            type="password"
            placeholder="At least 8 chars, upper, lower & digit"
            error={errors.new_password?.message}
            {...register("new_password")}
          />
          <Button type="submit" className="w-full" loading={isSubmitting}>
            Reset password
          </Button>
        </form>

        <div className="text-center text-sm">
          <Link
            to="/login"
            className="font-semibold text-[#4F46E5] hover:text-[#4338CA]"
          >
            Back to Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
