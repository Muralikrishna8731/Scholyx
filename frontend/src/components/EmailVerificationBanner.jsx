import { useState } from "react";
import { requestEmailVerification } from "../services/api.js";

export default function EmailVerificationBanner({ verified, onVerified }) {
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  if (verified !== false) return null;

  async function sendVerification() {
    setSending(true);
    setError("");
    try {
      const response = await requestEmailVerification();
      if (response.email_verified) {
        onVerified();
        return;
      }
      setMessage(response.detail || "Verification email sent. Check your inbox.");
    } catch (requestError) {
      setError(requestError.data?.detail || "We couldn't send the email. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="dashboard-panel email-verification-banner" aria-label="Email verification">
      <div className="email-verification-copy">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="2" y="4" width="20" height="16" rx="3" />
          <path d="m3 6 9 7 9-7" />
        </svg>
        <p role={error ? "alert" : "status"}>
          {sending
            ? "Sending verification email…"
            : error || message || "Verify your email address to receive reminders about upcoming scholarship deadlines."}
        </p>
      </div>
      <button className="dashboard-button" type="button" disabled={sending} onClick={sendVerification}>
        {sending ? "Sending…" : message ? "Resend verification email" : "Verify Email"}
      </button>
    </section>
  );
}
