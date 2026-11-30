const STATUS_DETAILS = {
  passed: { label: "Meets requirement", icon: "✓", className: "passed" },
  failed: { label: "Does not meet requirement", icon: "×", className: "failed" },
  unknown: {
    label: "More information needed",
    icon: "!",
    className: "unknown",
  },
  not_applicable: {
    label: "Not required",
    icon: "—",
    className: "not-applicable",
  },
};

const CRITERION_LABELS = {
  cgpa: "CGPA",
  pwd: "Disability status (PwD)",
  year_of_study: "Year of study",
  family_income: "Family income",
};

function formatValue(value) {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

function CriterionResult({ name, criterion }) {
  const status =
    STATUS_DETAILS[criterion?.status] || {
      label: "Status unavailable",
      icon: "?",
      className: "unknown",
    };
  const label =
    CRITERION_LABELS[name] ||
    name
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");

  return (
    <article className={`eligibility-criterion eligibility-criterion--${status.className}`}>
      <div className="eligibility-criterion-heading">
        <span className="eligibility-criterion-icon" aria-hidden="true">
          {status.icon}
        </span>
        <div className="eligibility-criterion-title">
          <h3>{label}</h3>
          <span className="eligibility-criterion-status">{status.label}</span>
        </div>
      </div>
      <p className="eligibility-criterion-reason">
        {criterion?.reason || "The API did not provide a reason for this result."}
      </p>
      {(criterion?.required !== undefined ||
        criterion?.actual !== undefined) && (
        <dl className="eligibility-values">
          {criterion.required !== undefined && (
            <div>
              <dt>Required</dt>
              <dd>{formatValue(criterion.required)}</dd>
            </div>
          )}
          {criterion.actual !== undefined && (
            <div>
              <dt>Your profile</dt>
              <dd>{formatValue(criterion.actual)}</dd>
            </div>
          )}
        </dl>
      )}
    </article>
  );
}

export default CriterionResult;
