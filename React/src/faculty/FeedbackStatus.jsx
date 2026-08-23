import React, { useEffect, useMemo, useState } from "react";
import api from "../utils/api";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import { SkeletonBlock, SkeletonTableRows } from "../components/Skeleton";
import { withMinimumDelay } from "../utils/withMinimumDelay";
import "./FeedbackStatus.css";
import "./FacultyWorkspace.css";

const FeedbackStatus = () => {
  const navigate = useNavigate();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
  const [semester, setSemester] = useState("");
  const [semesters, setSemesters] = useState([]);
  const [division, setDivision] = useState("");
  const [divisions, setDivisions] = useState([]);
  const [academicYear, setAcademicYear] = useState("");
  const [academicYears, setAcademicYears] = useState([]);
  const [tracker, setTracker] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!faculty || !faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
    }
  }, [faculty.facultyId, navigate]);

  // Load academic years dynamically
  useEffect(() => {
    api.get("/api/academic-years").then((res) => {
      setAcademicYears(res.data || []);
      const current = (res.data || []).find((y) => y.is_current);
      if (current) setAcademicYear(current.year);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const fetchSemesters = async () => {
      try {
        const response = await withMinimumDelay(api.get("/api/students/semesters"));
        setSemesters(response.data);
        if (response.data.length > 0) setSemester(response.data[0]);
      } catch (error) {
        console.error(error);
      }
    };

    fetchSemesters();
  }, []);

  useEffect(() => {
    if (!semester) return;

    const fetchDivisions = async () => {
      try {
        const response = await withMinimumDelay(api.get(`/api/students/classes?semester=${semester}`));
        setDivisions(response.data);
        setDivision((current) => current || response.data[0] || "");
      } catch (error) {
        console.error(error);
      }
    };

    fetchDivisions();
  }, [semester]);

  const fetchTracker = async () => {
    if (!semester || !division) {
      alert("Please select both semester and class.");
      return;
    }

    setLoading(true);
    try {
      const params = { semester, division };
      if (academicYear) params.academicYear = academicYear;

      const response = await withMinimumDelay(
        api.get(`/api/faculty/tracker/${faculty.facultyId}`, { params })
      );
      setTracker(response.data);
    } catch (error) {
      console.error(error);
      alert("Failed to load student engagement tracker.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (semester && division && faculty.facultyId) {
      fetchTracker();
    }
  }, [semester, division, faculty.facultyId, academicYear]);

  const pendingStudentIds = useMemo(
    () => (tracker?.students || []).filter((item) => item.pendingItems.length > 0).map((item) => item.studentId),
    [tracker]
  );

  const filteredStudents = useMemo(() => {
    const list = tracker?.students || [];
    if (!searchQuery.trim()) return list;
    const q = searchQuery.trim().toLowerCase();
    return list.filter(
      (s) => s.name?.toLowerCase().includes(q) || s.enrollment?.toLowerCase().includes(q)
    );
  }, [tracker, searchQuery]);

  const sendReminders = async (recipientIds, scope = "pending students") => {
    if (!recipientIds.length) {
      alert(`No ${scope} to notify.`);
      return;
    }

    setSending(true);
    try {
      await api.post("/api/notifications/reminders", {
        recipientIds,
        title: "Action Required: pending academic activity",
        message: `Please complete the latest ${tracker?.latestFeedback ? "feedback" : ""}${tracker?.latestFeedback && tracker?.latestQuiz ? " and " : ""}${tracker?.latestQuiz ? "quiz" : ""} assigned by your faculty.`,
        type: "faculty-reminder",
        relatedId: tracker?.latestQuiz?._id || tracker?.latestFeedback?._id || null
      });
      alert("Reminder notification sent.");
    } catch (error) {
      alert("Failed to send reminder.");
    } finally {
      setSending(false);
    }
  };

  const summaryCards = [
    { label: "Students", value: tracker?.summary?.totalStudents || 0 },
    { label: "Feedback Complete", value: tracker?.summary?.feedbackCompleted || 0 },
    { label: "Quiz Complete", value: tracker?.summary?.quizCompleted || 0 }
  ];

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>Student Engagement Tracker</strong>
            <span>Completion visibility and reminder workflow</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button onClick={() => navigate("/faculty/notifications")} className="faculty-secondary-btn">Notifications</button>
          <button onClick={() => navigate("/faculty/home")} className="faculty-action-btn">Back to Dashboard</button>
        </div>
      </header>

      <div className="faculty-page-body tracker-shell">
        <section className="tracker-filters">
          {/* Academic Year filter */}
          <div className="tracker-field">
            <label>Academic Year</label>
            <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)}>
              <option value="">All Years</option>
              {academicYears.map((yr) => (
                <option key={yr.id} value={yr.year}>
                  {yr.year}{yr.is_current ? " (Current)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="tracker-field">
            <label>Semester</label>
            <select value={semester} onChange={(event) => setSemester(event.target.value)}>
              {semesters.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>

          <div className="tracker-field">
            <label>Class</label>
            <select value={division} onChange={(event) => setDivision(event.target.value)}>
              {divisions.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>

          <div className="tracker-field">
            <label>Search</label>
            <input
              type="text"
              placeholder="Search by name or enrollment"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <button className="tracker-refresh-btn" onClick={fetchTracker}>
            Refresh
          </button>
        </section>

        <section className="tracker-summary-grid">
          {loading ? (
            <>
              <div className="tracker-summary-card"><SkeletonBlock className="tracker-skeleton-stat" /></div>
              <div className="tracker-summary-card"><SkeletonBlock className="tracker-skeleton-stat" /></div>
              <div className="tracker-summary-card"><SkeletonBlock className="tracker-skeleton-stat" /></div>
            </>
          ) : summaryCards.map((card) => (
            <div key={card.label} className="tracker-summary-card">
              <span>{card.label}</span>
              <strong>{card.value}</strong>
            </div>
          ))}
        </section>

        <section className="tracker-assignment-strip">
          <div className="tracker-assignment-card">
            <small>Academic Year</small>
            <strong>{academicYear || "All Years"}</strong>
            <span>{academicYear ? "Filtered by year" : "Showing all years"}</span>
          </div>
          <div className="tracker-assignment-card">
            <small>Latest Feedback</small>
            <strong>{tracker?.latestFeedback?.subject || "No published feedback"}</strong>
            <span>{tracker?.latestFeedback?.semester || "-"}</span>
          </div>
          <div className="tracker-assignment-card">
            <small>Latest Quiz</small>
            <strong>{tracker?.latestQuiz?.title || "No published quiz"}</strong>
            <span>{tracker?.latestQuiz?.subject || "-"}</span>
          </div>
          <button
            className="tracker-remind-btn"
            onClick={() => sendReminders(pendingStudentIds)}
            disabled={sending}
          >
            {sending ? "Sending..." : `Remind All Pending (${pendingStudentIds.length})`}
          </button>
        </section>

        <section className="tracker-table-card">
          {loading ? (
            <div className="tracker-skeleton-wrap">
              <SkeletonTableRows rows={5} columns={7} />
            </div>
          ) : !tracker?.students?.length ? (
            <div className="tracker-empty">No students found for the selected class.</div>
          ) : filteredStudents.length === 0 ? (
            <div className="tracker-empty">No students match your search.</div>
          ) : (
            <div className="tracker-table-wrap">
              <table className="tracker-table">
                <thead>
                  <tr>
                    <th>Enrollment</th>
                    <th>Name</th>
                    <th>Feedback</th>
                    <th>Quiz</th>
                    <th>Score</th>
                    <th>Pending</th>
                    <th>Reminder</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((studentRow) => (
                    <tr key={studentRow.studentId}>
                      <td>{studentRow.enrollment}</td>
                      <td>{studentRow.name}</td>
                      <td>
                        <span className={`tracker-pill ${studentRow.feedbackCompleted ? "tracker-pill--done" : "tracker-pill--pending"}`}>
                          {studentRow.feedbackCompleted ? "Completed" : "Pending"}
                        </span>
                      </td>
                      <td>
                        <span className={`tracker-pill ${studentRow.quizCompleted ? "tracker-pill--done" : "tracker-pill--pending"}`}>
                          {studentRow.quizCompleted ? "Completed" : "Pending"}
                        </span>
                      </td>
                      <td>{studentRow.quizScore || "-"}</td>
                      <td>{studentRow.pendingItems.length ? studentRow.pendingItems.join(", ") : "None"}</td>
                      <td>
                        <button
                          className="tracker-row-remind"
                          disabled={!studentRow.pendingItems.length || sending}
                          onClick={() => sendReminders([studentRow.studentId], studentRow.name)}
                        >
                          Remind
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default FeedbackStatus;
