import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import CriterionResult from "../components/eligibility/CriterionResult";
import { useAuth } from "../context/auth.js";
import { checkCatalogEligibility } from "../services/api";
import "../styles/scholarships.css";
import "../styles/eligibility.css";

const STATUS_GROUPS = [
  ["eligible", "Eligible"],
  ["incomplete", "More profile information needed"],
  ["ineligible", "Ineligible"],
];

function CatalogEligibility() {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const requestRef = useRef(null);
  const [check, setCheck] = useState({ status: "idle" });

  useEffect(() => () => requestRef.current?.abort(), []);

  async function runCheck() {
    const controller = new AbortController();
    requestRef.current = controller;
    setCheck({ status: "loading" });

    try {
      const { results } = await checkCatalogEligibility({ signal: controller.signal });
      if (!Array.isArray(results)) {
        throw new Error("Unexpected eligibility response.");
      }
      if (!controller.signal.aborted) {
        setCheck({ status: "complete", results });
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error?.status === 401) {
        await logout();
        navigate("/login", { replace: true, state: { from: location } });
        return;
      }
      const detail = error?.data?.detail;
      setCheck({
        status: "error",
        message: typeof detail === "string" && detail
          ? detail
          : "We couldn't check eligibility. Please try again.",
      });
    }
  }

  const needsProfile = check.results?.some((result) =>
    Object.values(result.criteria).some((criterion) => criterion.status === "unknown"),
  );

  return (
    <>
      <Navbar />
      <main className="scholarships-page">
        <header className="scholarships-header">
          <h1>Scholarship Eligibility Checker</h1>
          <p>Check your profile against all active scholarships on Scholyx.</p>
          <div className="eligibility-result-actions">
            <button
              type="button"
              className="eligibility-recheck-button"
              onClick={runCheck}
              disabled={check.status === "loading"}
            >
              {check.status === "complete" ? "Recheck eligibility" : "Check eligibility"}
            </button>
            {needsProfile && (
              <Link className="eligibility-profile-link" to="/profile" state={{ from: location }}>
                Update profile
              </Link>
            )}
          </div>
        </header>

        {check.status === "loading" && (
          <p className="eligibility-loading" role="status">Checking scholarship eligibility…</p>
        )}
        {check.status === "error" && (
          <p className="eligibility-error" role="alert">{check.message}</p>
        )}
        {check.status === "complete" && (
          <div className="catalog-eligibility-results">
            <p role="status">
              {check.results.length === 0
                ? "There are no active scholarships to check."
                : `Scholarships checked: ${check.results.length}`}
            </p>
            {STATUS_GROUPS.map(([status, label]) => {
              const results = check.results.filter((result) => result.overall_status === status);
              if (results.length === 0) return null;

              return (
                <section className={`catalog-eligibility-group eligibility-overall--${status}`} key={status}>
                  <h2>{label} ({results.length})</h2>
                  <ul>
                    {results.map(({ scholarship_id, scholarship_name, criteria }) => (
                      <li key={scholarship_id}>
                        <Link className="catalog-scholarship-link" to={`/scholarships/${scholarship_id}`}>
                          <span className="eligibility-back-link">{scholarship_name}</span>
                          <span className="eligibility-details-button">View Details</span>
                        </Link>
                        <details>
                          <summary>View criteria</summary>
                          <div className="eligibility-criteria-results">
                            {Object.entries(criteria)
                              .filter(([, criterion]) => criterion.status !== "not_applicable")
                              .map(([name, criterion]) => (
                                <CriterionResult key={name} name={name} criterion={criterion} />
                              ))}
                            {Object.values(criteria).every((criterion) => criterion.status === "not_applicable") && (
                              <p className="eligibility-empty-criteria">No profile criteria apply.</p>
                            )}
                          </div>
                        </details>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
            {check.results.length > 0 && (
              <p className="eligibility-disclaimer">
                Eligibility results are indicative only. Final approval is determined by the scholarship provider.
              </p>
            )}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

export default CatalogEligibility;
