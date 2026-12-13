import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Footer from "../components/Footer";
import EmailVerificationBanner from "../components/EmailVerificationBanner";
import Navbar from "../components/Navbar";
import ProfileCompletion from "../components/ProfileCompletion";
import { useAuth } from "../context/auth.js";
import {
  ApiError,
  fetchAllApplications,
  fetchProfile,
  fetchScholarshipDetails,
} from "../services/api.js";
import "../styles/dashboard.css";
import "../styles/profile.css";

const STATUS_LABELS = {
  NOT_APPLIED: "Not Applied",
  INTERESTED: "Interested",
  APPLIED: "Applied",
  UNDER_REVIEW: "Under Review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

function getScholarshipId(application) {
  if (application?.scholarship && typeof application.scholarship === "object") {
    return application.scholarship.id;
  }
  return application?.scholarship;
}

function getScholarship(application) {
  return application.scholarshipDetails ||
    (typeof application.scholarship === "object"
      ? application.scholarship
      : null);
}

function parseDate(value) {
  if (!value) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = parseDate(value);
  if (!date) return "No fixed deadline";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getDaysRemaining(value) {
  const deadline = parseDate(value);
  if (!deadline) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  deadline.setHours(0, 0, 0, 0);
  return Math.round((deadline.getTime() - today.getTime()) / 86400000);
}

function getDeadlineLabel(daysRemaining) {
  if (daysRemaining === 0) return "Due today";
  if (daysRemaining === 1) return "1 day left";
  return `${daysRemaining} days left`;
}

function getApplicationTimestamp(application) {
  const updated = Date.parse(application.updated_at || "");
  const created = Date.parse(application.created_at || "");
  return Number.isNaN(updated)
    ? Number.isNaN(created)
      ? 0
      : created
    : updated;
}

function getStatusLabel(status) {
  return STATUS_LABELS[status] || status || "Interested";
}

function getStatusClass(status) {
  return (status || "INTERESTED").toLowerCase().replaceAll("_", "-");
}

function enrichApplication(application, signal) {
  const scholarshipId = getScholarshipId(application);
  const embeddedScholarship =
    typeof application.scholarship === "object"
      ? application.scholarship
      : null;

  if (!scholarshipId) {
    return Promise.resolve({
      ...application,
      scholarshipDetails: embeddedScholarship,
    });
  }

  return fetchScholarshipDetails(scholarshipId, { signal })
    .then((scholarshipDetails) => ({
      ...application,
      scholarshipDetails: scholarshipDetails || embeddedScholarship,
    }))
    .catch((error) => {
      if (error instanceof ApiError && [401, 403].includes(error.status)) {
        throw error;
      }
      if (error?.name === "AbortError") {
        throw error;
      }
      return {
        ...application,
        scholarshipDetails: embeddedScholarship,
      };
    });
}

function LoadingDashboard() {
  return (
    <main className="dashboard-main" aria-label="Loading dashboard" aria-busy="true">
      <div className="dashboard-skeleton dashboard-skeleton--welcome" />
      <div className="dashboard-stats-grid">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            className="dashboard-skeleton dashboard-skeleton--stat"
            key={index}
          />
        ))}
      </div>
      <div className="dashboard-content-grid">
        <div className="dashboard-skeleton dashboard-skeleton--panel" />
        <div className="dashboard-skeleton dashboard-skeleton--panel" />
      </div>
      <p className="dashboard-loading-label" role="status">
        Loading your scholarship activity…
      </p>
    </main>
  );
}

function Dashboard() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(user);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let ignore = false;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const [profileResponse, applicationResponse] = await Promise.all([
          fetchProfile({ signal: controller.signal }),
          fetchAllApplications({ signal: controller.signal }),
        ]);
        const enrichedApplications = await Promise.all(
          applicationResponse.map((application) =>
            enrichApplication(application, controller.signal),
          ),
        );

        if (ignore) return;
        setProfile(profileResponse);
        setApplications(enrichedApplications);
      } catch (loadError) {
        if (ignore || loadError?.name === "AbortError") return;

        if (loadError instanceof ApiError && [401, 403].includes(loadError.status)) {
          await logout();
          navigate("/login", {
            state: {
              from: location,
              message: "Your session has expired. Please log in again.",
            },
            replace: true,
          });
          return;
        }

        if (loadError instanceof ApiError && loadError.status === 404) {
          await logout();
          navigate("/login", {
            state: {
              message: "This account does not have a student profile.",
            },
            replace: true,
          });
          return;
        }

        setError(
          loadError?.status === 0
            ? "We couldn't reach the server. Check your connection and try again."
            : "Your dashboard data couldn't be loaded. Please try again.",
        );
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadDashboard();

    function refreshProfile() {
      fetchProfile({ signal: controller.signal })
        .then((latestProfile) => {
          if (!ignore) setProfile(latestProfile);
        })
        .catch(() => {});
    }

    window.addEventListener("focus", refreshProfile);
    return () => {
      ignore = true;
      controller.abort();
      window.removeEventListener("focus", refreshProfile);
    };
  }, [retryCount, logout, navigate, location]);

  const stats = useMemo(() => {
    const countStatus = (status) =>
      applications.filter((application) => application.status === status).length;

    return [
      { label: "Tracked scholarships", value: applications.length, icon: "◎" },
      { label: "Interested", value: countStatus("INTERESTED"), icon: "♡" },
      { label: "Submitted", value: countStatus("APPLIED"), icon: "↗" },
      { label: "Under review", value: countStatus("UNDER_REVIEW"), icon: "◷" },
      { label: "Approved", value: countStatus("APPROVED"), icon: "✓" },
    ];
  }, [applications]);

  const upcomingDeadlines = useMemo(() => {
    return applications
      .map((application) => ({
        application,
        scholarship: getScholarship(application),
        daysRemaining: getDaysRemaining(getScholarship(application)?.deadline),
      }))
      .filter(({ daysRemaining }) => daysRemaining !== null && daysRemaining >= 0)
      .sort((first, second) => first.daysRemaining - second.daysRemaining)
      .slice(0, 4);
  }, [applications]);

  const recentApplications = useMemo(
    () =>
      [...applications]
        .sort(
          (first, second) =>
            getApplicationTimestamp(second) - getApplicationTimestamp(first),
        )
        .slice(0, 5),
    [applications],
  );

  const firstName =
    profile?.full_name?.trim().split(/\s+/)[0] ||
    user?.full_name?.trim().split(/\s+/)[0];

  return (
    <div className="dashboard-page">
      <Navbar />

      {loading ? (
        <LoadingDashboard />
      ) : error ? (
        <main className="dashboard-main">
          <section className="dashboard-error" role="alert">
            <span className="dashboard-section-eyebrow">STUDENT DASHBOARD</span>
            <h1>We couldn&apos;t load your dashboard</h1>
            <p>{error}</p>
            <button
              type="button"
              className="dashboard-button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Try again
            </button>
          </section>
        </main>
      ) : (
        <main className="dashboard-main">
          <section className="dashboard-welcome">
            <div>
              <span className="dashboard-section-eyebrow">STUDENT DASHBOARD</span>
              <h1>{firstName ? `Welcome back, ${firstName}` : "Welcome back"}</h1>
              <p>
                Keep an eye on your scholarships, application progress, and
                upcoming deadlines.
              </p>
            </div>
            <Link to="/scholarships" className="dashboard-button">
              Explore scholarships
              <span aria-hidden="true">→</span>
            </Link>
          </section>

          <EmailVerificationBanner
            verified={profile?.email_verified}
            onVerified={() => setProfile((current) => ({ ...current, email_verified: true }))}
          />

          <section aria-labelledby="dashboard-overview-title">
            <div className="dashboard-section-heading">
              <div>
                <h2 id="dashboard-overview-title">Your overview</h2>
                <p>A snapshot of your tracked scholarship activity.</p>
              </div>
            </div>
            <div className="dashboard-stats-grid">
              {stats.map((stat, index) => (
                <article className="dashboard-stat-card" key={stat.label}>
                  <span
                    className={`dashboard-stat-icon dashboard-stat-icon--${index}`}
                    aria-hidden="true"
                  >
                    {stat.icon}
                  </span>
                  <div>
                    <p>{stat.label}</p>
                    <strong>{stat.value}</strong>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <div className="dashboard-content-grid">
            <section
              className="dashboard-panel dashboard-profile-panel"
              aria-labelledby="dashboard-profile-title"
            >
              <div className="dashboard-section-heading">
                <div>
                  <h2 id="dashboard-profile-title">Complete your profile</h2>
                  <p>
                    Add your details to get more accurate eligibility checks.
                  </p>
                </div>
              </div>
              <ProfileCompletion
                profile={profile}
                className="dashboard-profile-completion"
              />
              <Link to="/profile" className="dashboard-text-link">
                {profile?.full_name ? "Update profile" : "Complete profile"}
                <span aria-hidden="true">→</span>
              </Link>
            </section>

            <section className="dashboard-panel" aria-labelledby="deadlines-title">
              <div className="dashboard-section-heading">
                <div>
                  <h2 id="deadlines-title">Upcoming deadlines</h2>
                  <p>Tracked scholarships with the nearest due dates.</p>
                </div>
                <Link to="/applications" className="dashboard-section-link">
                  View all
                </Link>
              </div>

              {upcomingDeadlines.length > 0 ? (
                <ul className="dashboard-deadline-list">
                  {upcomingDeadlines.map(({ application, scholarship, daysRemaining }) => {
                    const scholarshipId = getScholarshipId(application);
                    const urgency =
                      daysRemaining <= 3
                        ? "urgent"
                        : daysRemaining <= 7
                          ? "approaching"
                          : "normal";

                    return (
                      <li className="dashboard-deadline-item" key={application.id}>
                        <div className="dashboard-deadline-date">
                          <span className={`deadline-countdown deadline-countdown--${urgency}`}>
                            {getDeadlineLabel(daysRemaining)}
                          </span>
                          <span>{formatDate(scholarship?.deadline)}</span>
                        </div>
                        <div className="dashboard-deadline-info">
                          <h3>{scholarship?.name || "Scholarship details unavailable"}</h3>
                          <p>{scholarship?.provider || "Scholarship provider"}</p>
                        </div>
                        {scholarshipId && (
                          <Link
                            to={`/scholarships/${scholarshipId}`}
                            className="dashboard-icon-link"
                            aria-label={`View ${scholarship?.name || "scholarship"} details`}
                          >
                            →
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="dashboard-empty-state">
                  <span aria-hidden="true">◷</span>
                  <h3>No upcoming deadlines</h3>
                  <p>
                    Track a scholarship to see its deadline here. Expired
                    deadlines are kept out of this list.
                  </p>
                  <Link to="/scholarships" className="dashboard-text-link">
                    Explore scholarships <span aria-hidden="true">→</span>
                  </Link>
                </div>
              )}
            </section>
          </div>

          <section className="dashboard-panel dashboard-recent-panel">
            <div className="dashboard-section-heading">
              <div>
                <h2>Recent applications</h2>
                <p>Your most recently tracked or updated scholarships.</p>
              </div>
              <Link to="/applications" className="dashboard-button dashboard-button--secondary">
                View all applications
              </Link>
            </div>

            {recentApplications.length > 0 ? (
              <div className="dashboard-recent-list">
                {recentApplications.map((application) => {
                  const scholarship = getScholarship(application);
                  const scholarshipId = getScholarshipId(application);
                  const status = application.status || "INTERESTED";

                  return (
                    <article className="dashboard-recent-item" key={application.id}>
                      <div className="dashboard-recent-copy">
                        <h3>{scholarship?.name || "Scholarship details unavailable"}</h3>
                        <p>{scholarship?.provider || "Scholarship provider"}</p>
                      </div>
                      <span className={`dashboard-status dashboard-status--${getStatusClass(status)}`}>
                        {getStatusLabel(status)}
                      </span>
                      <div className="dashboard-recent-deadline">
                        <span>Deadline</span>
                        <strong>{formatDate(scholarship?.deadline)}</strong>
                      </div>
                      {scholarshipId ? (
                        <Link
                          to={`/scholarships/${scholarshipId}`}
                          className="dashboard-view-link"
                        >
                          View details
                        </Link>
                      ) : (
                        <span className="dashboard-view-link dashboard-view-link--disabled">
                          Details unavailable
                        </span>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="dashboard-empty-state dashboard-empty-state--wide">
                <span aria-hidden="true">✦</span>
                <h3>Your scholarship journey starts here</h3>
                <p>
                  Explore scholarships that interest you and track their
                  application progress from this dashboard.
                </p>
                <Link to="/scholarships" className="dashboard-button">
                  Explore scholarships <span aria-hidden="true">→</span>
                </Link>
              </div>
            )}
          </section>

          <section className="dashboard-quick-actions" aria-labelledby="quick-actions-title">
            <div className="dashboard-section-heading">
              <div>
                <h2 id="quick-actions-title">Quick actions</h2>
                <p>Jump back into your scholarship journey.</p>
              </div>
            </div>
            <div className="dashboard-actions-grid">
              <Link to="/scholarships" className="dashboard-action-card">
                <span aria-hidden="true">⌕</span>
                <div>
                  <strong>Explore scholarships</strong>
                  <small>Find opportunities that fit your goals</small>
                </div>
                <span className="dashboard-action-arrow" aria-hidden="true">→</span>
              </Link>
              <Link to="/profile" className="dashboard-action-card">
                <span aria-hidden="true">♙</span>
                <div>
                  <strong>Update profile</strong>
                  <small>Keep your student details up to date</small>
                </div>
                <span className="dashboard-action-arrow" aria-hidden="true">→</span>
              </Link>
              <Link to="/applications" className="dashboard-action-card">
                <span aria-hidden="true">▤</span>
                <div>
                  <strong>My applications</strong>
                  <small>Review your tracked scholarships</small>
                </div>
                <span className="dashboard-action-arrow" aria-hidden="true">→</span>
              </Link>
            </div>
          </section>
        </main>
      )}

      <Footer />
    </div>
  );
}

export default Dashboard;
