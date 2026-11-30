import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Footer from "../components/Footer";
import Navbar from "../components/Navbar";
import { ApiError, fetchProfile, updateProfile } from "../services/api.js";
import "../styles/profile.css";

const PROFILE_FIELDS = [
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
      [
        "DADRA_NAGAR_HAVELI_DAMAN_DIU",
        "Dadra and Nagar Haveli and Daman and Diu",
      ],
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
  { name: "college", label: "College", type: "text" },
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
    options: [
      ["true", "Yes"],
      ["false", "No"],
    ],
    boolean: true,
  },
  {
    name: "minority",
    label: "Minority status",
    options: [
      ["true", "Yes"],
      ["false", "No"],
    ],
    boolean: true,
  },
];

function toFormValues(profile) {
  return Object.fromEntries(
    PROFILE_FIELDS.map(({ name }) => {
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
    date_of_birth: values.date_of_birth || null,
    year_of_study: values.year_of_study
      ? Number(values.year_of_study)
      : null,
    percentage: values.percentage || null,
    cgpa: values.cgpa || null,
    family_income: values.family_income || null,
    pwd: values.pwd === "" ? null : values.pwd === "true",
    minority: values.minority === "" ? null : values.minority === "true",
  };
}

function readProfileError(error) {
  const detail = error?.data?.detail;
  if (typeof detail === "string" && detail) {
    return detail;
  }
  if (error?.status === 0) {
    return "We couldn't reach the server. Check your connection and try again.";
  }
  if (error?.status >= 500) {
    return "The profile service is unavailable right now. Please try again.";
  }
  return "We couldn't save your profile. Check the information and try again.";
}

function Profile() {
  const location = useLocation();
  const navigate = useNavigate();
  const returnTo = location.state?.from;
  const [values, setValues] = useState({});
  const [pageStatus, setPageStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchProfile({ signal: controller.signal })
      .then((profile) => {
        if (!controller.signal.aborted) {
          setValues(toFormValues(profile));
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
        setMessage(readProfileError(error));
        setMessageType("error");
        setPageStatus("error");
      });

    return () => controller.abort();
  }, [location, navigate, returnTo]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setMessage("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (savingRef.current) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setMessage("");

    try {
      const profile = await updateProfile(toProfilePayload(values));
      setValues(toFormValues(profile));
      setMessage("Your profile has been updated.");
      setMessageType("success");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        navigate("/login", {
          state: { from: returnTo || location },
          replace: true,
        });
        return;
      }
      setMessage(readProfileError(error));
      setMessageType("error");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="profile-page">
      <Navbar />
      <main className="profile-main">
        <section className="profile-card" aria-labelledby="profile-title">
          <span className="profile-eyebrow">STUDENT PROFILE</span>
          <h1 id="profile-title">Your profile</h1>
          <p className="profile-intro">
            Keep your details up to date to get accurate scholarship
            eligibility results. Only update information that applies to you.
          </p>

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
            <form className="profile-form" onSubmit={handleSubmit}>
              {PROFILE_FIELDS.map((field) => (
                <div className="profile-field" key={field.name}>
                  <label htmlFor={`profile-${field.name}`}>
                    {field.label}
                    {field.required && <span aria-hidden="true"> *</span>}
                  </label>
                  {field.options ? (
                    <select
                      id={`profile-${field.name}`}
                      name={field.name}
                      value={values[field.name] || ""}
                      onChange={handleChange}
                    >
                      <option value="">Not provided</option>
                      {field.options.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`profile-${field.name}`}
                      name={field.name}
                      type={field.type}
                      value={values[field.name] || ""}
                      onChange={handleChange}
                      required={field.required}
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      autoComplete={
                        field.name === "full_name" ? "name" : undefined
                      }
                    />
                  )}
                </div>
              ))}
              <button
                type="submit"
                className="profile-button"
                disabled={saving}
              >
                {saving ? "Saving profile…" : "Save Profile"}
              </button>
            </form>
          )}
          {returnTo?.pathname?.startsWith("/scholarships/") && (
            <Link className="profile-return-link" to={returnTo}>
              Return to scholarship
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
