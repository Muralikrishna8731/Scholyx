import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/auth.js";
import {
  ApiError,
  checkScholarshipEligibility,
} from "../../services/api.js";
import EligibilityResult from "./EligibilityResult.jsx";

function getErrorMessage(error) {
  const detail = error?.data?.detail;
  if (typeof detail === "string" && detail) {
    return detail;
  }
  if (error?.status === 0) {
    return "We couldn't reach the eligibility service. Check your connection and try again.";
  }
  if (error?.status === 404) {
    return "This scholarship is no longer available for eligibility checking.";
  }
  if (error?.status === 403) {
    return "You don't have permission to check eligibility with this account.";
  }
  if (error?.status >= 500) {
    return "The eligibility service is unavailable right now. Please try again.";
  }
  return "We couldn't check eligibility. Please try again.";
}

function EligibilityChecker({ scholarshipId }) {
  const { status: authStatus } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [checkState, setCheckState] = useState({
    status: "idle",
    result: null,
    error: "",
  });
  const checkingRef = useRef(false);
  const controllerRef = useRef(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      checkingRef.current = false;
    };
  }, [scholarshipId]);

  const checkEligibility = async () => {
    if (checkingRef.current) {
      return;
    }

    if (authStatus !== "authenticated") {
      navigate("/login", {
        state: {
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        },
      });
      return;
    }

    checkingRef.current = true;
    controllerRef.current = new AbortController();
    setCheckState({ status: "loading", result: null, error: "" });

    try {
      const result = await checkScholarshipEligibility(scholarshipId, {
        signal: controllerRef.current.signal,
      });
      setCheckState({ status: "complete", result, error: "" });
    } catch (error) {
      if (error?.name === "AbortError") {
        return;
      }
      if (error instanceof ApiError && error.status === 401) {
        navigate("/login", {
          state: {
            from: {
              pathname: location.pathname,
              search: location.search,
              hash: location.hash,
            },
          },
        });
        return;
      }
      setCheckState({
        status: "error",
        result: null,
        error: getErrorMessage(error),
      });
    } finally {
      checkingRef.current = false;
    }
  };

  const profileLink = {
    pathname: "/profile",
    state: {
      from: {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash,
      },
    },
  };

  return (
    <section
      id="eligibility-checker"
      className="details-card eligibility-checker"
      aria-labelledby="eligibility-checker-title"
    >
      <div className="details-section-heading">
        <span className="details-section-icon" aria-hidden="true">
          ✓
        </span>
        <div>
          <h2 id="eligibility-checker-title">Check your eligibility</h2>
          <p>
            We&apos;ll compare this scholarship&apos;s requirements with the
            information in your student profile.
          </p>
        </div>
      </div>

      {checkState.status === "idle" && (
        <div className="eligibility-start">
          <p>
            No extra information is needed here. Your saved profile will be
            checked securely.
          </p>
          <button
            type="button"
            className="eligibility-check-button"
            onClick={checkEligibility}
            disabled={authStatus === "loading"}
          >
            {authStatus === "loading" ? "Checking session…" : "Check Eligibility"}
          </button>
          {authStatus === "anonymous" && (
            <p className="eligibility-auth-note">
              You&apos;ll be asked to log in before checking.
            </p>
          )}
        </div>
      )}

      {checkState.status === "loading" && (
        <div className="eligibility-loading" role="status" aria-live="polite">
          <span className="eligibility-spinner" aria-hidden="true" />
          Checking your profile against the scholarship requirements…
        </div>
      )}

      {checkState.status === "error" && (
        <div className="eligibility-error" role="alert">
          <p>{checkState.error}</p>
          <button
            type="button"
            className="eligibility-recheck-button"
            onClick={checkEligibility}
          >
            Try again
          </button>
        </div>
      )}

      {checkState.status === "complete" && (
        <EligibilityResult
          result={checkState.result}
          onRecheck={checkEligibility}
          profileLink={profileLink}
        />
      )}
      {checkState.status !== "complete" && (
        <p className="eligibility-disclaimer">
          Eligibility results are indicative only. Final approval is determined
          by the scholarship provider.
        </p>
      )}
      {checkState.status === "complete" && (
        <Link className="eligibility-back-link" to="/scholarships">
          Browse more scholarships
        </Link>
      )}
    </section>
  );
}

export default EligibilityChecker;
