export const OTP_RESEND_COOLDOWN_MS = 60_000;

export function otpResendSeconds(deadline: number, now = Date.now()) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
