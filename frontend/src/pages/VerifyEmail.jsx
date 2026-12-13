import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { confirmEmailVerification } from "../services/api.js";
import "../styles/dashboard.css";

export default function VerifyEmail() {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");

  async function verify() {
    setError("");
    setVerifying(true);
    try {
      await confirmEmailVerification(token);
      setVerified(true);
      window.history.replaceState(window.history.state, "", window.location.pathname);
    } catch (requestError) {
      setError(requestError.data?.detail || "Email verification failed. Please try again.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <main className="dashboard-main">
      <section className="dashboard-panel email-verification-page" aria-labelledby="email-verification-title">
        <h1 id="email-verification-title">Verify your email address</h1>
        {verified && <p role="status">Your email address has been verified.</p>}
        {!verified && !token && <p role="alert">This verification link is invalid.</p>}
        {error && <p role="alert">{error}</p>}
        {!verified && token && (
          <button className="dashboard-button" type="button" onClick={verify} disabled={verifying}>
            {verifying ? "Verifying…" : "Verify Email"}
          </button>
        )}
        <Link className="dashboard-text-link" to="/dashboard">Go to dashboard</Link>
      </section>
    </main>
  );
}
