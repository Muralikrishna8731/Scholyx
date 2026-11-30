import { Link } from "react-router-dom";
import CriterionResult from "./CriterionResult.jsx";

const OVERALL_STATUS = {
  eligible: {
    label: "Eligible",
    summary: "You meet all applicable requirements for this scholarship.",
  },
  ineligible: {
    label: "Ineligible",
    summary: "One or more scholarship requirements are not met.",
  },
  incomplete: {
    label: "Incomplete",
    summary: "Add the missing profile information to complete this check.",
  },
};

function EligibilityResult({ result, onRecheck, profileLink }) {
  const overall =
    OVERALL_STATUS[result?.overall_status] || {
      label: "Unable to determine",
      summary: "The eligibility status was not recognized.",
    };
  const criteria =
    result?.criteria && typeof result.criteria === "object"
      ? Object.entries(result.criteria)
      : [];
  const missingCriteria = criteria.filter(
    ([, criterion]) => criterion?.status === "unknown",
  );

  return (
    <div className="eligibility-result">
      <div
        className={`eligibility-overall eligibility-overall--${result?.overall_status || "unknown"}`}
        role="status"
        aria-live="polite"
      >
        <span className="eligibility-overall-icon" aria-hidden="true">
          {result?.overall_status === "eligible"
            ? "✓"
            : result?.overall_status === "ineligible"
              ? "×"
              : result?.overall_status === "incomplete"
                ? "!"
                : "?"}
        </span>
        <div>
          <h3>{overall.label}</h3>
          <p>{overall.summary}</p>
        </div>
      </div>

      {missingCriteria.length > 0 && (
        <div className="eligibility-missing" role="note">
          <strong>Profile information needed</strong>
          <p>
            {missingCriteria
              .map(([name]) =>
                name
                  .split("_")
                  .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                  .join(" "),
              )
              .join(", ")}{" "}
            {missingCriteria.length === 1 ? "is" : "are"} missing from your
            profile.
          </p>
          <div className="eligibility-result-actions">
            <Link
              className="eligibility-profile-link"
              to={profileLink.pathname}
              state={profileLink.state}
            >
              Update Profile
            </Link>
            <button
              type="button"
              className="eligibility-recheck-button"
              onClick={onRecheck}
            >
              Recheck eligibility
            </button>
          </div>
        </div>
      )}

      <div className="eligibility-criteria-results">
        {criteria.map(([name, criterion]) => (
          <CriterionResult
            key={name}
            name={name}
            criterion={criterion}
          />
        ))}
        {criteria.length === 0 && (
          <p className="eligibility-empty-criteria">
            No individual criteria were returned by the eligibility service.
          </p>
        )}
      </div>

      {missingCriteria.length === 0 && (
        <button
          type="button"
          className="eligibility-recheck-button"
          onClick={onRecheck}
        >
          Recheck eligibility
        </button>
      )}
      <p className="eligibility-disclaimer">
        Eligibility results are indicative only. Final approval is determined
        by the scholarship provider.
      </p>
    </div>
  );
}

export default EligibilityResult;
