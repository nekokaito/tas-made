export function loginMessage(error?: string) {
  if (error === "google")
    return "Google sign-in was not completed. Please try again.";
  return error === "confirmation"
    ? "This confirmation link is invalid or has expired. Try logging in if you've already confirmed your email."
    : error === "account"
      ? "Your customer account is unavailable. Please contact the store for help."
      : "";
}
