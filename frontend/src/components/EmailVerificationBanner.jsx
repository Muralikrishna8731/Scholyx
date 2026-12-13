import { useState } from "react";
import { requestEmailVerification } from "../services/api.js";

export default function EmailVerificationBanner({ verified, onVerified }) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  if (verified !== false) return null;

  async function sendVerification() {
    setSending(true);
    setMessage("");
    setError("");
    try {
      const response = await requestEmailVerification();
      if (response.email_verified) {
        onVerified();
        return;
      }
      setSent(true);
      setMessage(response.detail);
    } catch (requestError) {
      setError(requestError.data?.detail || "We couldn't send the email. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="dashboard-panel email-verification-banner" aria-label="Email verification">
      <div>
        <p>Verify your email address to receive reminders about upcoming scholarship deadlines.</p>
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      <button className="dashboard-button" type="button" disabled={sending} onClick={sendVerification}>
        {sending ? "Sending…" : sent ? "Resend verification email" : "Verify Email"}
      </button>
    </section>
  );
}
