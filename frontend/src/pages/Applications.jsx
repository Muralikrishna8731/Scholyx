
import "../styles/applications.css";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import {
  fetchApplications,
  fetchScholarshipDetails,
  updateApplication,
} from "../services/api";

const STATUS_OPTIONS = [
  { value: "NOT_APPLIED", label: "Not Applied" },
  { value: "INTERESTED", label: "Interested" },
  { value: "APPLIED", label: "Applied" },
  { value: "UNDER_REVIEW", label: "Under Review" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

function formatDate(value) {
  if (!value) return "Not specified";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getStatusLabel(status) {
  return (
    STATUS_OPTIONS.find((option) => option.value === status)?.label ||
    status ||
    "Interested"
  );
}

function Applications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortOrder, setSortOrder] = useState("earliest");

  const [notesDrafts, setNotesDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let ignore = false;

    async function loadApplications() {
      try {
        setLoading(true);
        setError("");

        const response = await fetchApplications({
          signal: controller.signal,
        });

        const applicationList = Array.isArray(response)
          ? response
          : response?.results || [];

        const enrichedApplications = await Promise.all(
          applicationList.map(async (application) => {
            const scholarshipId =
              typeof application.scholarship === "object"
                ? application.scholarship?.id
                : application.scholarship;

            if (!scholarshipId) {
              return {
                ...application,
                scholarshipDetails: null,
              };
            }

            try {
              const scholarshipDetails =
                await fetchScholarshipDetails(scholarshipId, {
                  signal: controller.signal,
                });

              return {
                ...application,
                scholarshipDetails,
              };
            } catch {
              return {
                ...application,
                scholarshipDetails: null,
              };
            }
          }),
        );

        if (ignore) return;

        setApplications(enrichedApplications);

        const initialNotes = {};
        enrichedApplications.forEach((application) => {
          initialNotes[application.id] = application.notes || "";
        });
        setNotesDrafts(initialNotes);
      } catch (loadError) {
        if (!ignore && loadError?.name !== "AbortError") {
          setError(
            loadError?.status === 401
              ? "Your session has expired. Please log in again."
              : "Unable to load your tracked applications. Please try again.",
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadApplications();

    return () => {
      ignore = true;
      controller.abort();
    };
  }, []);

  const filteredApplications = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    const filtered = applications.filter((application) => {
      const scholarship = application.scholarshipDetails;
      const name = scholarship?.name || "";
      const provider = scholarship?.provider || "";

      const matchesSearch =
        !normalizedSearch ||
        name.toLowerCase().includes(normalizedSearch) ||
        provider.toLowerCase().includes(normalizedSearch);

      const matchesStatus =
        !statusFilter || application.status === statusFilter;

      return matchesSearch && matchesStatus;
    });

    return filtered.sort((first, second) => {
      const firstDeadline = first.scholarshipDetails?.deadline;
      const secondDeadline = second.scholarshipDetails?.deadline;

      if (!firstDeadline && !secondDeadline) return 0;
      if (!firstDeadline) return 1;
      if (!secondDeadline) return -1;

      const difference =
        new Date(firstDeadline).getTime() -
        new Date(secondDeadline).getTime();

      return sortOrder === "latest" ? -difference : difference;
    });
  }, [applications, search, statusFilter, sortOrder]);

  async function handleStatusChange(applicationId, nextStatus) {
    const previousApplications = applications;

    setUpdatingStatusId(applicationId);
    setNotice("");

    setApplications((current) =>
      current.map((application) =>
        application.id === applicationId
          ? { ...application, status: nextStatus }
          : application,
      ),
    );

    try {
      const updated = await updateApplication(applicationId, {
        status: nextStatus,
      });

      setApplications((current) =>
        current.map((application) =>
          application.id === applicationId
            ? { ...application, ...updated }
            : application,
        ),
      );

      setNotice("Application status updated.");
    } catch (updateError) {
      setApplications(previousApplications);
      setNotice(
        updateError?.status === 401
          ? "Your session has expired. Please log in again."
          : "Could not update status. Please try again.",
      );
    } finally {
      setUpdatingStatusId(null);
    }
  }

  async function handleSaveNotes(applicationId) {
    setSavingId(applicationId);
    setNotice("");

    try {
      const updated = await updateApplication(applicationId, {
        notes: notesDrafts[applicationId] || "",
      });

      setApplications((current) =>
        current.map((application) =>
          application.id === applicationId
            ? { ...application, ...updated }
            : application,
        ),
      );

      setNotice("Notes saved.");
    } catch (saveError) {
      setNotice(
        saveError?.status === 401
          ? "Your session has expired. Please log in again."
          : "Could not save notes. Please try again.",
      );
    } finally {
      setSavingId(null);
    }
  }

  function clearFilters() {
    setSearch("");
    setStatusFilter("");
    setSortOrder("earliest");
  }

  return (
    <>
      <Navbar />

      <main className="applications-page">
        <header className="applications-header">
          <span className="applications-eyebrow">
            STUDENT DASHBOARD
          </span>
          <h1>My Applications</h1>
          <p>
            Keep track of scholarships you are interested in
            and monitor your application progress.
          </p>
        </header>

        <section className="applications-toolbar">
          <div className="applications-search">
            <label htmlFor="application-search">
              Search scholarships
            </label>
            <input
              id="application-search"
              type="search"
              placeholder="Search by scholarship or provider..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="applications-filter">
            <label htmlFor="application-status-filter">
              Status
            </label>
            <select
              id="application-status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="applications-filter">
            <label htmlFor="application-sort">
              Deadline
            </label>
            <select
              id="application-sort"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
            >
              <option value="earliest">Earliest first</option>
              <option value="latest">Latest first</option>
            </select>
          </div>

          <button
            type="button"
            className="applications-clear-btn"
            onClick={clearFilters}
          >
            Clear Filters
          </button>
        </section>

        {notice && (
          <p className="applications-notice" role="status">
            {notice}
          </p>
        )}

        {!loading && !error && (
          <p className="applications-count">
            Showing {filteredApplications.length} of{" "}
            {applications.length} tracked scholarships
          </p>
        )}

        {loading && (
          <div className="applications-state">
            <p>Loading your applications...</p>
          </div>
        )}

        {error && !loading && (
          <div className="applications-state applications-error">
            <h2>Something went wrong</h2>
            <p>{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && applications.length === 0 && (
          <div className="applications-state">
            <h2>No tracked scholarships yet</h2>
            <p>
              Explore scholarships and add the ones you want
              to keep track of.
            </p>
            <Link
              to="/scholarships"
              className="applications-primary-btn"
            >
              Explore Scholarships
            </Link>
          </div>
        )}

        {!loading &&
          !error &&
          applications.length > 0 &&
          filteredApplications.length === 0 && (
            <div className="applications-state">
              <h2>No matching applications</h2>
              <p>Try changing your search or status filter.</p>
              <button
                type="button"
                className="applications-primary-btn"
                onClick={clearFilters}
              >
                Clear Filters
              </button>
            </div>
          )}

        {!loading && !error && filteredApplications.length > 0 && (
          <section className="applications-list">
            {filteredApplications.map((application) => {
              const scholarship = application.scholarshipDetails;
              const scholarshipId =
                typeof application.scholarship === "object"
                  ? application.scholarship?.id
                  : application.scholarship;

              const scholarshipName =
                scholarship?.name || "Scholarship details unavailable";

              const statusClass = (application.status || "INTERESTED")
                .toLowerCase()
                .replaceAll("_", "-");

              return (
                <article
                  className="application-card"
                  key={application.id}
                >
                  <div className="application-card-header">
                    <div>
                      <span className="application-card-label">
                        TRACKED SCHOLARSHIP
                      </span>
                      <h2>{scholarshipName}</h2>
                      <p className="application-provider">
                        {scholarship?.provider ||
                          "Scholarship Provider"}
                      </p>
                    </div>

                    <span
                      className={`application-status status-${statusClass}`}
                    >
                      {getStatusLabel(application.status)}
                    </span>
                  </div>

                  <div className="application-details">
                    <p>
                      <strong>Amount</strong>
                      <span>
                        {scholarship?.amount ?? "Not specified"}
                      </span>
                    </p>
                    <p>
                      <strong>Deadline</strong>
                      <span>
                        {formatDate(scholarship?.deadline)}
                      </span>
                    </p>
                  </div>

                  <div className="application-control">
                    <label htmlFor={`status-${application.id}`}>
                      Update Status
                    </label>
                    <select
                      id={`status-${application.id}`}
                      value={application.status || "INTERESTED"}
                      disabled={updatingStatusId === application.id}
                      onChange={(event) =>
                        handleStatusChange(
                          application.id,
                          event.target.value,
                        )
                      }
                    >
                      {STATUS_OPTIONS.map((option) => (
                        <option
                          key={option.value}
                          value={option.value}
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="application-notes">
                    <label htmlFor={`notes-${application.id}`}>
                      Personal Notes
                    </label>
                    <textarea
                      id={`notes-${application.id}`}
                      rows={3}
                      placeholder="Add reminders or notes about this scholarship..."
                      value={notesDrafts[application.id] || ""}
                      onChange={(event) =>
                        setNotesDrafts((current) => ({
                          ...current,
                          [application.id]: event.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="application-save-btn"
                      disabled={savingId === application.id}
                      onClick={() =>
                        handleSaveNotes(application.id)
                      }
                    >
                      {savingId === application.id
                        ? "Saving..."
                        : "Save Notes"}
                    </button>
                  </div>

                  <div className="application-card-actions">
                    {scholarshipId && (
                      <Link
                        to={`/scholarships/${scholarshipId}`}
                        className="application-view-btn"
                      >
                        View Scholarship
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      <Footer />
    </>
  );
}

export default Applications;
