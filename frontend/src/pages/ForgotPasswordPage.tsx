import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import { authApi } from "../api/endpoints";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { useToast } from "../context/ToastContext";
import { extractErrorMessage } from "../utils/format";

const schema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

export function ForgotPasswordPage() {
  const { showToast } = useToast();
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: z.infer<typeof schema>) => {
    try {
      const res = await authApi.forgotPassword(values.email);
      setSubmitted(true);
      showToast(res.message, "success");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-7 shadow-sm space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">
            Reset your password
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Enter your account email to receive a password reset token.
          </p>
        </div>

        {submitted ? (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900">
            Reset instructions have been dispatched. Once you have your reset
            token, continue to the{" "}
            <Link to="/reset-password" className="font-bold underline">
              reset password page
            </Link>
            .
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label="Email"
              type="email"
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register("email")}
            />
            <Button type="submit" className="w-full" loading={isSubmitting}>
              Send reset instructions
            </Button>
          </form>
        )}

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
