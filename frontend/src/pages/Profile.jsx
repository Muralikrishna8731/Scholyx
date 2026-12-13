
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Footer from "../components/Footer";
import Navbar from "../components/Navbar";
import ProfileCompletion from "../components/ProfileCompletion";
import { ApiError, fetchProfile, updateProfile } from "../services/api.js";
import {
  getAcademicScoreType,
  getProfileFields,
} from "../utils/profileCompletion.js";
import "../styles/profile.css";

const PROFILE_SECTIONS = [
  {
    title: "Personal information",
    showEmail: true,
    description: "Basic details used to identify your scholarship eligibility.",
    fields: [
      { name: "full_name", label: "Full name", type: "text", required: true },
      { name: "date_of_birth", label: "Date of birth", type: "date" },
      {
        name: "gender",
        label: "Gender",
        options: [
          ["MALE", "Male"],
          ["FEMALE", "Female"],
          ["OTHER", "Other"],
          ["PREFER_NOT_TO_SAY", "Prefer not to say"],
        ],
      },
      {
        name: "state",
        label: "State or union territory",
        options: [
          ["ANDHRA_PRADESH", "Andhra Pradesh"],
          ["ARUNACHAL_PRADESH", "Arunachal Pradesh"],
          ["ASSAM", "Assam"],
          ["BIHAR", "Bihar"],
          ["CHHATTISGARH", "Chhattisgarh"],
          ["GOA", "Goa"],
          ["GUJARAT", "Gujarat"],
          ["HARYANA", "Haryana"],
          ["HIMACHAL_PRADESH", "Himachal Pradesh"],
          ["JHARKHAND", "Jharkhand"],
          ["KARNATAKA", "Karnataka"],
          ["KERALA", "Kerala"],
          ["MADHYA_PRADESH", "Madhya Pradesh"],
          ["MAHARASHTRA", "Maharashtra"],
          ["MANIPUR", "Manipur"],
          ["MEGHALAYA", "Meghalaya"],
          ["MIZORAM", "Mizoram"],
          ["NAGALAND", "Nagaland"],
          ["ODISHA", "Odisha"],
          ["PUNJAB", "Punjab"],
          ["RAJASTHAN", "Rajasthan"],
          ["SIKKIM", "Sikkim"],
          ["TAMIL_NADU", "Tamil Nadu"],
          ["TELANGANA", "Telangana"],
          ["TRIPURA", "Tripura"],
          ["UTTAR_PRADESH", "Uttar Pradesh"],
          ["UTTARAKHAND", "Uttarakhand"],
          ["WEST_BENGAL", "West Bengal"],
          ["DELHI", "Delhi"],
          ["JAMMU_KASHMIR", "Jammu and Kashmir"],
          ["LADAKH", "Ladakh"],
          ["PUDUCHERRY", "Puducherry"],
          ["CHANDIGARH", "Chandigarh"],
          ["ANDAMAN_NICOBAR", "Andaman and Nicobar Islands"],
          ["LAKSHADWEEP", "Lakshadweep"],
          ["DADRA_NAGAR_HAVELI_DAMAN_DIU", "Dadra and Nagar Haveli and Daman and Diu"],
        ],
      },
      { name: "district", label: "District", type: "text" },
      {
        name: "category",
        label: "Category",
        options: [
          ["GENERAL", "General"],
          ["OBC", "OBC"],
          ["SC", "SC"],
          ["ST", "ST"],
          ["EWS", "EWS"],
        ],
      },
    ],
  },
  {
    title: "Academic information",
    description: "Your current education details and academic performance.",
    fields: [
      { name: "college", label: "College", type: "text" },
      {
        name: "course",
        label: "Course",
        options: [
          ["BE_BTECH", "B.E./B.Tech"],
          ["BSC", "B.Sc"],
          ["BCOM", "B.Com"],
          ["BA", "B.A"],
          ["BCA", "BCA"],
          ["BBA", "BBA"],
          ["ME_MTECH", "M.E./M.Tech"],
          ["MSC", "M.Sc"],
          ["MCA", "MCA"],
          ["MBA", "MBA"],
          ["DIPLOMA", "Diploma"],
          ["OTHER", "Other"],
        ],
      },
      {
        name: "branch",
        label: "Branch",
        options: [
          ["CSE", "Computer Science"],
          ["ISE", "Information Science"],
          ["AIML", "AI and Machine Learning"],
          ["DATA_SCIENCE", "Data Science"],
          ["ECE", "Electronics and Communication"],
          ["EEE", "Electrical and Electronics"],
          ["MECHANICAL", "Mechanical"],
          ["CIVIL", "Civil"],
          ["OTHER", "Other"],
        ],
      },
      {
        name: "year_of_study",
        label: "Year of study",
        options: [
          ["1", "1st year"],
          ["2", "2nd year"],
          ["3", "3rd year"],
          ["4", "4th year"],
          ["5", "5th year"],
          ["6", "6th year"],
        ],
      },
      {
        name: "percentage",
        label: "Percentage",
        type: "number",
        min: "0",
        max: "100",
        step: "0.01",
      },
      {
        name: "cgpa",
        label: "CGPA",
        type: "number",
        min: "0",
        max: "10",
        step: "0.01",
      },
    ],
  },
  {
    title: "Financial and additional information",
    description: "Additional details used by scholarship eligibility checks.",
    fields: [
      {
        name: "family_income",
        label: "Annual family income (₹)",
        type: "number",
        min: "0",
        step: "0.01",
      },
      {
        name: "pwd",
        label: "Person with disability",
        boolean: true,
        options: [
          ["true", "Yes"],
          ["false", "No"],
        ],
      },
      {
        name: "minority",
        label: "Minority status",
        boolean: true,
        options: [
          ["true", "Yes"],
          ["false", "No"],
        ],
      },
    ],
  },
];

const ALL_FIELDS = PROFILE_SECTIONS.flatMap((section) => section.fields);
const ACADEMIC_SCORE_TYPES = ["percentage", "cgpa"];

const EMPTY_VALUES = Object.fromEntries(
  ALL_FIELDS.map(({ name }) => [name, ""]),
);

function toFormValues(profile) {
  return Object.fromEntries(
    ALL_FIELDS.map(({ name }) => {
      const value = profile?.[name];
      return [
        name,
        value === null || value === undefined ? "" : String(value),
      ];
    }),
  );
}

function toProfilePayload(values) {
  return {
    ...values,
    full_name: values.full_name.trim(),
    date_of_birth: values.date_of_birth || null,
    year_of_study: values.year_of_study
      ? Number(values.year_of_study)
      : null,
    percentage: values.percentage === "" ? null : Number(values.percentage),
    cgpa: values.cgpa === "" ? null : Number(values.cgpa),
    family_income:
      values.family_income === "" ? null : Number(values.family_income),
    pwd: values.pwd === "" ? null : values.pwd === "true",
    minority: values.minority === "" ? null : values.minority === "true",
  };
}

function validateProfile(values) {
  const errors = {};

  if (!values.full_name.trim()) {
    errors.full_name = "Full name is required.";
  } else if (values.full_name.trim().length > 150) {
    errors.full_name = "Full name cannot exceed 150 characters.";
  }

  if (values.date_of_birth) {
    const today = new Date();
    const todayString = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");

    if (values.date_of_birth > todayString) {
      errors.date_of_birth = "Date of birth cannot be in the future.";
    }
  }

  const numericFields = [
    {
      name: "percentage",
      label: "Percentage",
      min: 0,
      max: 100,
    },
    { name: "cgpa", label: "CGPA", min: 0, max: 10 },
    {
      name: "family_income",
      label: "Annual family income",
      min: 0,
    },
  ];

  numericFields.forEach(({ name, label, min, max }) => {
    const value = values[name];

    if (value === "") return;

    const number = Number(value);

    if (!Number.isFinite(number)) {
      errors[name] = `Enter a valid ${label.toLowerCase()}.`;
    } else if (number < min || (max !== undefined && number > max)) {
      errors[name] =
        max !== undefined
          ? `${label} must be between ${min} and ${max}.`
          : `${label} cannot be negative.`;
    } else if (!/^\d+(\.\d{1,2})?$/.test(value)) {
      errors[name] = `${label} can have at most 2 decimal places.`;
    }
  });

  return errors;
}

function readProfileErrors(error) {
  const data = error?.data;

  if (data && typeof data === "object") {
    const fieldErrors = {};

    Object.entries(data).forEach(([key, value]) => {
      if (key === "detail") return;

      const message = Array.isArray(value) ? value[0] : value;

      if (typeof message === "string") {
        fieldErrors[key] = message;
      }
    });

    if (Object.keys(fieldErrors).length > 0) {
      return {
        message: "Please correct the highlighted fields.",
        fields: fieldErrors,
      };
    }

    if (typeof data.detail === "string") {
      return { message: data.detail, fields: {} };
    }
  }

  if (error?.status === 0) {
    return {
      message: "We couldn't reach the server. Check your connection and try again.",
      fields: {},
    };
  }

  if (error?.status >= 500) {
    return {
      message: "The profile service is unavailable right now. Please try again.",
      fields: {},
    };
  }

  return {
    message: "We couldn't save your profile. Check the information and try again.",
    fields: {},
  };
}

function getDisplayValue(field, value) {
  if (value === "" || value === null || value === undefined) {
    return "Not provided";
  }

  if (field.boolean) {
    return value === "true" ? "Yes" : "No";
  }

  if (field.options) {
    return (
      field.options.find(([optionValue]) => optionValue === value)?.[1] ||
      value
    );
  }

  if (field.name === "percentage") return `${value}%`;

  return value;
}

function getVisibleFields(section, academicScoreType) {
  if (section.title !== "Academic information") {
    return section.fields;
  }

  return section.fields.filter(
    ({ name }) =>
      !ACADEMIC_SCORE_TYPES.includes(name) || name === academicScoreType,
  );
}

function Profile() {
  const location = useLocation();
  const navigate = useNavigate();
  const returnTo = location.state?.from;

  const [values, setValues] = useState(EMPTY_VALUES);
  const [savedProfile, setSavedProfile] = useState(null);
  const [pageStatus, setPageStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const [fieldErrors, setFieldErrors] = useState({});
  const [academicScoreType, setAcademicScoreType] = useState("percentage");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const savingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    fetchProfile({ signal: controller.signal })
      .then((profile) => {
        if (!controller.signal.aborted) {
          const formValues = toFormValues(profile);
          setValues(formValues);
          setSavedProfile(profile);
          setAcademicScoreType(getAcademicScoreType(formValues));
          setPageStatus("ready");
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === "AbortError") {
          return;
        }

        if (error instanceof ApiError && error.status === 401) {
          navigate("/login", {
            state: { from: returnTo || location },
            replace: true,
          });
          return;
        }

        setMessage(readProfileErrors(error).message);
        setMessageType("error");
        setPageStatus("error");
      });

    return () => controller.abort();
  }, [location, navigate, returnTo]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[name];
      return next;
    });
    setMessage("");
  };

  const handleAcademicScoreTypeChange = (event) => {
    const nextType = event.target.value;
    const inactiveType = nextType === "percentage" ? "cgpa" : "percentage";

    setAcademicScoreType(nextType);
    setValues((current) => ({ ...current, [inactiveType]: "" }));
    setFieldErrors((current) => {
      const next = { ...current };
      ACADEMIC_SCORE_TYPES.forEach((name) => delete next[name]);
      return next;
    });
    setMessage("");
  };

  const handleEdit = () => {
    setValues(toFormValues(savedProfile));
    setFieldErrors({});
    setMessage("");
    setEditing(true);
  };

  const handleCancel = () => {
    const savedValues = toFormValues(savedProfile);
    setValues(savedValues);
    setAcademicScoreType(getAcademicScoreType(savedValues));
    setFieldErrors({});
    setMessage("");
    setEditing(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (savingRef.current) return;

    const errors = validateProfile(values);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setMessage("Please correct the highlighted fields before saving.");
      setMessageType("error");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setMessage("");
    setFieldErrors({});

    try {
      const profile = await updateProfile(toProfilePayload(values));
      const updatedValues = toFormValues(profile);

      setValues(updatedValues);
      setSavedProfile(profile);
      setAcademicScoreType(getAcademicScoreType(updatedValues));
      setEditing(false);
      setMessage("Your profile has been updated successfully.");
      setMessageType("success");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        navigate("/login", {
          state: { from: returnTo || location },
          replace: true,
        });
        return;
      }

      const result = readProfileErrors(error);
      setMessage(result.message);
      setMessageType("error");
      setFieldErrors(result.fields);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const renderField = (field) => {
    const fieldId = `profile-${field.name}`;
    const error = fieldErrors[field.name];
    const value = values[field.name] ?? "";

    return (
      <div className="profile-field" key={field.name}>
        <label htmlFor={fieldId}>
          {field.label}
          {field.required && <span aria-hidden="true"> *</span>}
        </label>

        {editing ? (
          field.options ? (
            <select
              id={fieldId}
              name={field.name}
              value={value}
              onChange={handleChange}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${fieldId}-error` : undefined}
            >
              <option value="">Not provided</option>
              {field.options.map(([optionValue, label]) => (
                <option key={optionValue} value={optionValue}>
                  {label}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={fieldId}
              name={field.name}
              type={field.type}
              value={value}
              onChange={handleChange}
              required={field.required}
              min={field.min}
              max={field.max}
              step={field.step}
              autoComplete={
                field.name === "full_name" ? "name" : undefined
              }
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${fieldId}-error` : undefined}
            />
          )
        ) : (
          <p className="profile-field-value">
            {getDisplayValue(field, value)}
          </p>
        )}

        {error && (
          <span
            className="profile-field-error"
            id={`${fieldId}-error`}
            role="alert"
          >
            {error}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="profile-page">
      <Navbar />

      <main className="profile-main">
        <section className="profile-card" aria-labelledby="profile-title">
          <div className="profile-header">
            <div>
              <span className="profile-eyebrow">STUDENT PROFILE</span>
              <h1 id="profile-title">Your profile</h1>
              <p className="profile-intro">
                Keep your details up to date to get accurate scholarship
                eligibility results. Only provide information that applies to you.
              </p>
            </div>

            {pageStatus === "ready" && !editing && (
              <button
                type="button"
                className="profile-button profile-edit-button"
                onClick={handleEdit}
              >
                Edit profile
              </button>
            )}
          </div>

          {message && (
            <div
              className={`profile-message profile-message--${messageType}`}
              role={messageType === "error" ? "alert" : "status"}
            >
              {message}
            </div>
          )}

          {pageStatus === "loading" && (
            <p className="profile-state" role="status">
              Loading your profile…
            </p>
          )}

          {pageStatus === "error" && (
            <button
              type="button"
              className="profile-button"
              onClick={() => window.location.reload()}
            >
              Try again
            </button>
          )}

          {pageStatus === "ready" && (
            <>
              <ProfileCompletion
                profile={values}
                fields={getProfileFields(academicScoreType)}
              />

              <form onSubmit={handleSubmit} noValidate>
                {PROFILE_SECTIONS.map((section) => {
                  const visibleFields = getVisibleFields(
                    section,
                    academicScoreType,
                  );
                  const missingFields = visibleFields.filter(
                    (field) => values[field.name] === "",
                  );

                  return (
                    <section
                      className="profile-section"
                      key={section.title}
                      aria-labelledby={`section-${section.title}`}
                    >
                      <div className="profile-section-header">
                        <div>
                          <h2 id={`section-${section.title}`}>
                            {section.title}
                          </h2>
                          <p>{section.description}</p>
                        </div>

                        {missingFields.length > 0 && (
                          <span className="profile-missing-count">
                            {missingFields.length} missing
                          </span>
                        )}
                      </div>

                      {section.title === "Academic information" && editing && (
                        <fieldset className="profile-score-choice">
                          <legend>Academic score</legend>
                          <div className="profile-score-options">
                            {ACADEMIC_SCORE_TYPES.map((scoreType) => (
                              <label
                                className="profile-score-option"
                                key={scoreType}
                              >
                                <input
                                  type="radio"
                                  name="academic-score-type"
                                  value={scoreType}
                                  checked={academicScoreType === scoreType}
                                  onChange={handleAcademicScoreTypeChange}
                                />
                                <span>
                                  {scoreType === "percentage"
                                    ? "Percentage"
                                    : "CGPA"}
                                </span>
                              </label>
                            ))}
                          </div>
                          <p>Choose the format your institution uses.</p>
                        </fieldset>
                      )}

                      <div className="profile-form">
                        {section.showEmail && (
                          <div className="profile-field">
                            <label htmlFor="profile-email">
                              Email address{editing && " (read-only)"}
                              {savedProfile.email_verified && (
                                <span className="profile-email-verified">
                                  <svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16">
                                    <circle cx="8" cy="8" r="8" fill="currentColor" />
                                    <path d="M4 8l3 3 5-6" fill="none" stroke="white" strokeWidth="2" />
                                  </svg>
                                  Verified
                                </span>
                              )}
                            </label>
                            <input id="profile-email" type="email" value={savedProfile.email ?? ""} readOnly />
                          </div>
                        )}
                        {visibleFields.map(renderField)}
                      </div>
                    </section>
                  );
                })}

                {editing && (
                  <div className="profile-actions">
                    <button
                      type="submit"
                      className="profile-button"
                      disabled={saving}
                    >
                      {saving ? "Saving profile…" : "Save changes"}
                    </button>

                    <button
                      type="button"
                      className="profile-button profile-cancel-button"
                      onClick={handleCancel}
                      disabled={saving}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </form>
            </>
          )}

          {returnTo?.pathname?.startsWith("/scholarships/") && (
            <Link className="profile-return-link" to={returnTo}>
              Return to scholarship
            </Link>
          )}

          {returnTo?.pathname === "/eligibility" && (
            <Link className="profile-return-link" to={returnTo}>
              Return to eligibility checker
            </Link>
          )}

          {!returnTo && (
            <Link className="profile-return-link" to="/scholarships">
              Browse scholarships
            </Link>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default Profile;
