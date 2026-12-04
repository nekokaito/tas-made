"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { OTPInput, REGEXP_ONLY_DIGITS } from "input-otp";
import { ArrowLeft, ArrowUpRight, LoaderCircle, MailCheck } from "lucide-react";
import { authRequest, AuthRequestError } from "@/lib/auth/client";
import { pendingOnboarding } from "@/lib/onboarding-progress";
import { useOnboardingStore } from "@/lib/onboarding-store";
import {
  OTP_RESEND_COOLDOWN_MS,
  otpResendSeconds,
} from "@/lib/auth/otp-cooldown";
import styles from "./customer-auth.module.css";

interface CustomerEmailFlowProps {
  mode: "signup" | "recovery";
  initialEmail?: string;
  deadlines: Map<string, number>;
  onChangeEmail?: () => void;
  onComplete: () => void;
}

export default function CustomerEmailFlow({
  mode,
  initialEmail = "",
  deadlines,
  onChangeEmail,
  onComplete,
}: CustomerEmailFlowProps) {
  const recovery = mode === "recovery";
  const path = recovery ? "recovery" : "verification";
  const [email, setEmail] = useState(initialEmail);
  const [stage, setStage] = useState(initialEmail ? "verify" : "email");
  const [token, setToken] = useState("");
  const [deadline, setDeadline] = useState(
    () => deadlines.get(initialEmail) ?? 0,
  );
  const [seconds, setSeconds] = useState(() => otpResendSeconds(deadline));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  const otpInput = useRef<HTMLInputElement>(null);
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (stage === "verify") otpInput.current?.focus();
    if (stage === "email" || stage === "password") firstField.current?.focus();
  }, [stage]);

  // Tick independently of renders so throttled tabs catch up using the deadline.
  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => {
      const remaining = otpResendSeconds(deadline);
      setSeconds(remaining);
      if (!remaining) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [deadline]);

  function setResendDeadline(value: number) {
    setDeadline(value);
    setSeconds(otpResendSeconds(value));
  }

  async function run(label: string, action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(label);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (error) {
      if (
        error instanceof AuthRequestError &&
        error.code === "recovery_expired"
      ) {
        setStage("email");
      }
      setError(
        error instanceof AuthRequestError
          ? error.message
          : "We couldn't complete that request. Please try again.",
      );
    } finally {
      pending.current = false;
      setBusy("");
    }
  }

  function requestCode(address: string, resend = false) {
    void run(resend ? "Resending…" : "Sending…", async () => {
      const currentDeadline = deadlines.get(address) ?? 0;
      if (!otpResendSeconds(currentDeadline)) {
        try {
          await authRequest(path, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: address }),
          });
        } catch (error) {
          if (error instanceof AuthRequestError && error.status === 429) {
            const nextDeadline = Date.now() + OTP_RESEND_COOLDOWN_MS;
            deadlines.set(address, nextDeadline);
            setResendDeadline(nextDeadline);
          }
          throw error;
        }
        const nextDeadline = Date.now() + OTP_RESEND_COOLDOWN_MS;
        deadlines.set(address, nextDeadline);
        if (resend)
          setNotice(
            recovery
              ? "If an account exists, a new code has been requested."
              : "Resend requested. If your email is already verified, sign in instead.",
          );
      }
      setEmail(address);
      setResendDeadline(deadlines.get(address) ?? 0);
      setToken("");
      setStage("verify");
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    if (stage === "email") {
      requestCode(String(values.get("email")).trim().toLowerCase());
      return;
    }
    if (stage === "verify") {
      if (!/^[0-9]{6}$/.test(token)) {
        setError("Enter the six-digit code.");
        otpInput.current?.focus();
        return;
      }
      void run("Verifying…", async () => {
        const verified = await authRequest<{
          verified: boolean;
          customerId?: string;
        }>(path, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, token }),
        });
        setToken("");
        setStage(recovery ? "password" : "complete");
        if (!recovery) {
          if (verified.customerId && !pendingOnboarding(verified.customerId)) {
            useOnboardingStore.getState().verifiedSignup(verified.customerId);
          }
          onComplete();
        }
      });
      return;
    }
    if (stage === "password") {
      const password = values.get("password");
      const confirmPassword = values.get("confirmPassword");
      if (password !== confirmPassword) {
        setError("Your passwords do not match.");
        return;
      }
      void run("Saving password…", async () => {
        const result = await authRequest<{ signOutRequired: boolean }>(path, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, confirmPassword }),
        });
        setStage(result.signOutRequired ? "signout" : "complete");
        if (!result.signOutRequired) onComplete();
      });
    }
    if (stage === "signout") {
      void run("Signing out…", async () => {
        await authRequest(path, { method: "DELETE" });
        setStage("complete");
        onComplete();
      });
    }
  }

  function changeEmail() {
    if (pending.current) return;
    if (onChangeEmail) {
      onChangeEmail();
      return;
    }
    setError("");
    setNotice("");
    setToken("");
    setStage("email");
  }

  const headings: Record<string, [string, string, string]> = {
    email: [
      "Reset your password",
      "Enter your email to request a six-digit code.",
      "Send recovery code",
    ],
    verify: [
      "Check your inbox",
      recovery
        ? `If an account exists for ${email}, you'll receive a six-digit code. Check your spam folder too.`
        : `Enter the six-digit code sent to ${email}. Check your spam folder or request a new code if needed.`,
      "Verify code",
    ],
    password: [
      "Choose a new password",
      "Your code is verified. Use at least six characters.",
      "Update password",
    ],
    signout: [
      "Password updated",
      "Finish signing out before returning to login.",
      "Finish signing out",
    ],
    complete: recovery
      ? ["Password updated", "Returning to login…", ""]
      : ["Email verified", "Signing you in…", ""],
  };
  const [title, description, action] = headings[stage];

  return (
    <>
      <div className={styles.formHeading}>
        <span className={styles.smallFlower}>
          <MailCheck size={22} aria-hidden="true" />
        </span>
        <h1 id="auth-title" className="loubag-font">
          {title}
        </h1>
        <p id="email-flow-description" className={styles.emailFlowDescription}>
          {description}
        </p>
      </div>
      {stage !== "complete" && (
        <form className={styles.form} onSubmit={submit}>
          <fieldset disabled={Boolean(busy)}>
            {stage === "email" && (
              <label>
                Email address
                <input
                  ref={firstField}
                  name="email"
                  type="email"
                  autoComplete="email"
                  defaultValue={email}
                  maxLength={254}
                  placeholder="you@example.com"
                  required
                />
              </label>
            )}
            {stage === "verify" && (
              <div>
                <label htmlFor="customer-email-code">Six-digit code</label>
                <OTPInput
                  id="customer-email-code"
                  ref={otpInput}
                  value={token}
                  onChange={setToken}
                  maxLength={6}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-describedby="email-flow-description"
                  pattern={REGEXP_ONLY_DIGITS}
                  pasteTransformer={(value) => value.replace(/[\s-]/g, "")}
                  render={({ slots }) => (
                    <div className={styles.otpSlots} aria-hidden="true">
                      {slots.map(({ char, isActive }, index) => (
                        <span
                          key={index}
                          className={styles.otpSlot}
                          data-active={isActive}
                        >
                          {char}
                        </span>
                      ))}
                    </div>
                  )}
                />
              </div>
            )}
            {stage === "password" && (
              <>
                <label>
                  New password
                  <input
                    ref={firstField}
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    maxLength={72}
                    required
                  />
                </label>
                <label>
                  Confirm new password
                  <input
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    maxLength={72}
                    required
                  />
                </label>
              </>
            )}
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className={styles.flowNotice} role="status">
                {notice}
              </p>
            )}
            <button type="submit" className={styles.submit}>
              {busy || action}
              {busy ? (
                <LoaderCircle
                  className="animate-spin"
                  size={18}
                  aria-hidden="true"
                />
              ) : (
                <ArrowUpRight size={18} aria-hidden="true" />
              )}
            </button>
            {stage === "verify" && (
              <div className={styles.flowActions}>
                <button
                  type="button"
                  disabled={seconds > 0}
                  onClick={() => requestCode(email, true)}
                >
                  {seconds > 0 ? `Resend in ${seconds}s` : "Resend code"}
                </button>
                <button type="button" onClick={changeEmail}>
                  Change email
                </button>
              </div>
            )}
          </fieldset>
        </form>
      )}
      {recovery && (stage === "email" || stage === "verify") && (
        <Link className={`back-button ${styles.flowBack}`} href="/login">
          <ArrowLeft size={16} aria-hidden="true" /> Back to login
        </Link>
      )}
    </>
  );
}
