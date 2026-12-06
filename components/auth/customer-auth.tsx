"use client";

import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { FaGoogle } from "react-icons/fa";
import {
  ArrowUpRight,
  Eye,
  EyeOff,
  Flower2,
  Heart,
  LoaderCircle,
  Sparkles,
} from "lucide-react";
import { authRequest, AuthRequestError } from "@/lib/auth/client";
import { OTP_RESEND_COOLDOWN_MS } from "@/lib/auth/otp-cooldown";
import CustomerEmailFlow from "./CustomerEmailFlow";
import styles from "./customer-auth.module.css";

export default function CustomerAuth({
  mode,
  initialError = "",
  initialNotice = "",
  successPath = "/profile",
}: {
  mode: "login" | "signup" | "recovery";
  initialError?: string;
  initialNotice?: string;
  successPath?:
    | "/checkout"
    | `/checkout?${string}`
    | "/profile"
    | "/complaint"
    | "/orders"
    | `/orders?${string}`;
}) {
  const signup = mode === "signup";
  const recovery = mode === "recovery";
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const section = root.current;
    if (!section) return;

    const media = gsap.matchMedia();
    media.add(
      {
        motion: "(prefers-reduced-motion: no-preference)",
        desktop: "(width > 800px)",
      },
      ({ conditions }) => {
        if (!conditions?.motion) return;
        const select = gsap.utils.selector(section);
        const timeline = gsap.timeline({
          defaults: { ease: "power2.out", duration: 0.75 },
        });
        timeline.from('[data-auth="card"]', { y: 30, autoAlpha: 0 }, 0);
        if (!conditions.desktop) return;

        timeline
          .from('[data-auth="story"]', { y: 24, autoAlpha: 0 }, 0)
          .from(
            '[data-auth="bunny"]',
            { y: 18, scale: 0.95, autoAlpha: 0, duration: 0.9 },
            0.2,
          );
        gsap.to(select('[data-auth="bunny"]'), {
          y: -8,
          rotation: 3,
          duration: 2.8,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          delay: 1.5,
        });
        gsap.to(select('[data-auth="sparkle"]'), {
          rotation: 15,
          scale: 1.12,
          duration: 2.2,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      },
      section,
    );
    return () => media.revert();
  }, [mode]);
  const [showPassword, setShowPassword] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [prefill, setPrefill] = useState({ name: "", email: "", phone: "" });
  const [deadlines] = useState(() => new Map<string, number>());
  const submitting = useRef(false);
  const google = useMutation({
    mutationFn: async () => {
      const destination = new URL(successPath, window.location.origin);
      return authRequest<{ url: string }>("google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          checkout: destination.pathname === "/checkout",
          ...(destination.pathname === "/complaint" && { complaint: true }),
          ...(destination.pathname === "/orders" && { orders: true }),
          order: destination.searchParams.get("order") ?? undefined,
          attempt: destination.searchParams.get("attempt") ?? undefined,
        }),
      });
    },
    onSuccess: ({ url }) => window.location.assign(url),
    onSettled: () => {
      submitting.current = false;
    },
  });
  function finishAuth() {
    router.replace(successPath);
    router.refresh();
  }
  const mutation = useMutation({
    mutationFn: (data: Record<string, FormDataEntryValue | null>) =>
      authRequest<{ confirmationRequired?: boolean }>(
        signup ? "signup" : "session",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
      ),
    onSuccess: (data, values) => {
      form.current?.reset();
      if (data.confirmationRequired) {
        const email = String(values.email).trim().toLowerCase();
        deadlines.set(email, Date.now() + OTP_RESEND_COOLDOWN_MS);
        setPrefill({
          email,
          name: String(values.name),
          phone: String(values.phone),
        });
        setVerificationEmail(email);
      } else {
        finishAuth();
      }
    },
    onError: (error, values) => {
      if (
        !(error instanceof AuthRequestError) ||
        error.code !== "email_not_confirmed" ||
        signup
      )
        return;
      const email = String(values.email).trim().toLowerCase();
      setPrefill({ email, name: "", phone: "" });
      form.current?.reset();
      setVerificationEmail(email);
    },
    onSettled: () => {
      submitting.current = false;
    },
  });
  const busy =
    mutation.isPending ||
    (mutation.isSuccess && !mutation.data?.confirmationRequired);
  return (
    <main ref={root} className={styles.page} data-mode={mode}>
      <div className={styles.layout}>
        <section
          data-auth="story"
          className={styles.story}
          aria-label="Made with a little love"
        >
          <h2 className="loubag-font">
            A little yarn.
            <br />A lot of <em>love.</em>
          </h2>
          <p>
            Little handmade things.
            <br />A place to call your own.
          </p>
          <div className={styles.picture}>
            <div className={styles.orbit} aria-hidden="true" />
            <Image
              data-auth="bunny"
              src="/home/collection/plushie.png"
              alt="A handmade crochet bunny with a burgundy bow"
              width={290}
              height={390}
              priority
              sizes="(max-width: 800px) 180px, 290px"
              className={styles.bunny}
            />
            <span className={styles.sticker}>
              <Heart size={14} aria-hidden="true" /> stitched with care
            </span>
            <Sparkles
              data-auth="sparkle"
              className={styles.sparkle}
              aria-hidden="true"
            />
          </div>
        </section>
        <section
          data-auth="card"
          className={styles.card}
          aria-labelledby="auth-title"
        >
          <div className={styles.tabs} aria-label="Customer account">
            <Link
              href="/login"
              aria-current={mode === "login" ? "page" : undefined}
            >
              Log in
            </Link>
            <Link href="/signup" aria-current={signup ? "page" : undefined}>
              Sign up
            </Link>
          </div>
          {recovery || verificationEmail ? (
            <CustomerEmailFlow
              mode={recovery ? "recovery" : "signup"}
              initialEmail={verificationEmail}
              deadlines={deadlines}
              onChangeEmail={
                recovery
                  ? undefined
                  : () => {
                      mutation.reset();
                      setVerificationEmail("");
                    }
              }
              onComplete={
                recovery
                  ? () => router.replace("/login?reset=success")
                  : finishAuth
              }
            />
          ) : (
            <>
              <div className={styles.formHeading}>
                <div className={styles.headingActions}>
                  <span className={styles.smallFlower}>
                    <Flower2 size={22} aria-hidden="true" />
                  </span>
                  <button
                    type="button"
                    className={styles.googleButton}
                    aria-label="Continue with Google"
                    title="Continue with Google"
                    aria-busy={google.isPending}
                    disabled={busy || google.isPending}
                    onClick={() => {
                      if (submitting.current) return;
                      submitting.current = true;
                      google.mutate();
                    }}
                  >
                    {google.isPending ? (
                      <LoaderCircle
                        size={18}
                        className="motion-safe:animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <FaGoogle size={18} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {google.error && (
                  <p className={styles.error} role="alert">
                    {google.error.message}
                  </p>
                )}
                <h1 id="auth-title" className="loubag-font">
                  {signup ? "Let's get cozy." : "Hello again, lovely."}
                </h1>
                <p>
                  {signup
                    ? "Make a little space for all your favorites."
                    : "Your little corner of handmade happiness awaits."}
                </p>
              </div>
              <form
                ref={form}
                className={styles.form}
                onSubmit={(event) => {
                  event.preventDefault();
                  if (busy || submitting.current) return;
                  const values = new FormData(event.currentTarget);
                  submitting.current = true;
                  mutation.mutate({
                    email: values.get("email"),
                    password: values.get("password"),
                    ...(signup
                      ? {
                          name: values.get("name"),
                          phone: values.get("phone"),
                          confirmPassword: values.get("confirmPassword"),
                        }
                      : {}),
                  });
                }}
              >
                <fieldset disabled={busy || google.isPending}>
                  {signup && (
                    <label htmlFor="customer-name">
                      Your name
                      <input
                        id="customer-name"
                        name="name"
                        defaultValue={prefill.name}
                        autoComplete="name"
                        placeholder="What should we call you?"
                        maxLength={160}
                        required
                      />
                    </label>
                  )}
                  <label htmlFor="customer-email">
                    Email address
                    <input
                      id="customer-email"
                      name="email"
                      defaultValue={prefill.email}
                      type="email"
                      autoComplete={signup ? "email" : "username"}
                      placeholder="you@example.com"
                      maxLength={254}
                      required
                    />
                  </label>
                  {signup && (
                    <label htmlFor="customer-phone">
                      Phone number
                      <input
                        id="customer-phone"
                        name="phone"
                        defaultValue={prefill.phone}
                        type="tel"
                        autoComplete="tel"
                        placeholder="Your contact number"
                        maxLength={30}
                        minLength={7}
                        required
                      />
                    </label>
                  )}
                  <div className={styles.passwordField}>
                    <label htmlFor="customer-password">Password</label>
                    <div className={styles.passwordInput}>
                      <input
                        id="customer-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete={
                          signup ? "new-password" : "current-password"
                        }
                        placeholder={
                          signup
                            ? "Make it at least 6 characters"
                            : "Your password"
                        }
                        minLength={signup ? 6 : 1}
                        maxLength={signup ? 72 : 1024}
                        aria-describedby={signup ? "password-hint" : undefined}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        aria-pressed={showPassword}
                      >
                        {showPassword ? (
                          <EyeOff size={18} aria-hidden="true" />
                        ) : (
                          <Eye size={18} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {signup && (
                      <p id="password-hint" className={styles.hint}>
                        Use 6 or more characters. Never share your password.
                      </p>
                    )}
                  </div>
                  {signup && (
                    <label htmlFor="customer-confirm-password">
                      Confirm password
                      <input
                        id="customer-confirm-password"
                        name="confirmPassword"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        maxLength={72}
                        required
                        placeholder="One more time, please"
                      />
                    </label>
                  )}
                  {(mutation.error ||
                    (!mutation.isSuccess && initialError)) && (
                    <p className={styles.error} role="alert">
                      {mutation.error instanceof AuthRequestError &&
                      mutation.error.code === "customer_email_exists" ? (
                        <>
                          This email is already registered. You can{" "}
                          <Link className="underline" href="/login">
                            sign in
                          </Link>{" "}
                          or{" "}
                          <Link className="underline" href="/forgot-password">
                            reset your password
                          </Link>{" "}
                          if you forgot it.
                        </>
                      ) : (
                        mutation.error?.message || initialError
                      )}
                    </p>
                  )}
                  {initialNotice && (
                    <p className={styles.flowNotice} role="status">
                      {initialNotice}
                    </p>
                  )}
                  <button
                    type="submit"
                    className={styles.submit}
                    disabled={busy}
                  >
                    {busy ? (
                      <>
                        <LoaderCircle
                          className="animate-spin"
                          size={18}
                          aria-hidden="true"
                        />
                        {signup
                          ? "Creating your account..."
                          : "Logging you in..."}
                      </>
                    ) : (
                      <>
                        {signup ? "Create my account" : "Log in"}
                        <ArrowUpRight size={18} aria-hidden="true" />
                      </>
                    )}
                  </button>
                </fieldset>
              </form>
              {!signup && (
                <p className={styles.switchPrompt}>
                  <Link href="/forgot-password">Forgot your password?</Link>
                </p>
              )}
              {signup && (
                <p className={styles.hint}>
                  You can upload your profile photo after signing in.
                </p>
              )}
              <p className={styles.switchPrompt}>
                {signup
                  ? "Already part of the little club?"
                  : "New around here?"}{" "}
                <Link href={signup ? "/login" : "/signup"}>
                  {signup ? "Log in" : "Create an account"}
                </Link>
              </p>
            </>
          )}
          <div className={styles.cardFooter}>
            <Heart size={13} aria-hidden="true" /> A little account. A lot to
            love.
          </div>
        </section>
      </div>
    </main>
  );
}
