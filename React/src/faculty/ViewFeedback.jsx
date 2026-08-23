import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import api from "../utils/api";
import { useNavigate, useLocation } from "react-router-dom";
import rcti from "../assets/rcti.png";
import { SkeletonCard } from "../components/Skeleton";
import { withMinimumDelay } from "../utils/withMinimumDelay";
import "./ViewFeedback.css";
import "./FacultyWorkspace.css";

const ViewFeedback = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");

  // Read academicYear from URL query params (e.g. when linked from AcademicYearManagement)
  const urlParams = new URLSearchParams(location.search);
  const initialAcademicYear = urlParams.get("academicYear") || "";

  const [feedbacks, setFeedbacks] = useState([]);
  const [semester, setSemester] = useState("");
  const [semesters, setSemesters] = useState([]);
  const [division, setDivision] = useState("");
  const [divisions, setDivisions] = useState([]);
  const [academicYear, setAcademicYear] = useState(initialAcademicYear);
  const [academicYears, setAcademicYears] = useState([]);
  const [academicTerm, setAcademicTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const academicTerms = ["Odd", "Even"];

  useEffect(() => {
    if (!faculty || !faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
    }
  }, [faculty.facultyId, navigate]);

  // Load academic years dropdown
  useEffect(() => {
    api.get("/api/academic-years").then((res) => {
      setAcademicYears(res.data || []);
      // Auto-select current year if no initial param
      if (!initialAcademicYear) {
        const current = (res.data || []).find((y) => y.is_current);
        if (current) setAcademicYear(current.year);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const fetchSemesters = async () => {
      try {
        const response = await withMinimumDelay(api.get("/api/students/semesters"));
        setSemesters(response.data);
        if (response.data.length > 0) {
          setSemester(response.data[0]);
        }
      } catch (_) {
        // ignore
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
        setDivision("");
      } catch (_) {
        // ignore
      }
    };

    fetchDivisions();
  }, [semester]);

  useEffect(() => {
    if (!semester) return;

    const fetchFeedbacks = async () => {
      try {
        setLoading(true);
        const semesterParam = semester.includes("Sem") ? semester : `Sem ${semester}`;
        const params = { semester: semesterParam, status: "published", type: "faculty" };
        if (academicYear) params.academicYear = academicYear;
        if (academicTerm) params.academicTerm = academicTerm;

        const response = await withMinimumDelay(
          api.get(`/api/feedback/faculty/${faculty.facultyId}`, { params })
        );
        setFeedbacks(response.data);
      } catch (_) {
        // ignore
      } finally {
        setLoading(false);
      }
    };

    fetchFeedbacks();
  }, [semester, faculty.facultyId, academicYear, academicTerm]);

  const calculateSatisfaction = (feedback) => {
    if (!feedback.totalResponses) return 0;

    let totalScore = 0;
    let totalWeights = 0;
    feedback.questions
      .filter((question) => question.type === "rating")
      .forEach((question) => {
        const stats = question.stats || {};
        const weighted =
          (stats[3] || 0) * 3 +
          (stats[2] || 0) * 2 +
          (stats[1] || 0);
        const votes =
          (stats[3] || 0) +
          (stats[2] || 0) +
          (stats[1] || 0);

        totalScore += weighted;
        totalWeights += votes;
      });

    return totalWeights > 0 ? Math.round((totalScore / (totalWeights * 3)) * 100) : 0;
  };

  const visibleFeedbacks = division ? feedbacks.filter((item) => item.division === division) : feedbacks;

  // ===== EXCEL DOWNLOAD =====
  const downloadExcel = () => {
    if (!visibleFeedbacks.length) {
      alert("No feedbacks to download.");
      return;
    }
    setDownloading(true);
    try {
      const rows = [];

      visibleFeedbacks.forEach((fb) => {
        const satisfaction = calculateSatisfaction(fb);
        fb.questions.forEach((q, idx) => {
          const stats = q.stats || {};
          rows.push({
            "Academic Year": fb.academicYear || "–",
            "Admission Year": fb.admissionYear || "–",
            "Academic Term": fb.academicTerm || "–",
            "Semester": fb.semester || "–",
            "Batch": fb.division || "–",
            "Subject": fb.subject || "–",
            "Question #": `Q${idx + 1}`,
            "Question": q.question || "",
            "Type": q.type || "rating",
            "High (3)": q.type === "rating" ? (stats[3] || 0) : "–",
            "Moderate (2)": q.type === "rating" ? (stats[2] || 0) : "–",
            "Low (1)": q.type === "rating" ? (stats[1] || 0) : "–",
            "Total Responses": fb.totalResponses || 0,
            "Satisfaction %": satisfaction,
            "Faculty ID": fb.facultyId || "–"
          });
        });
      });

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Feedback Report");

      const yearLabel = academicYear || "All";
      const semLabel = semester || "All";
      const divLabel = division || "All";
      XLSX.writeFile(wb, `Feedback_Report_${yearLabel}_${semLabel}_${divLabel}.xlsx`);
    } catch (err) {
      console.error("Excel download error:", err);
      alert("Failed to generate Excel file.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>Feedback Reports</strong>
            <span>Published feedback performance and response quality</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button onClick={downloadExcel} className="faculty-secondary-btn" disabled={downloading || loading}>
            {downloading ? "Generating..." : "⬇ Download Excel"}
          </button>
          <button onClick={() => navigate("/faculty/create-feedback")} className="faculty-secondary-btn">Create Feedback</button>
          <button onClick={() => navigate("/faculty/home")} className="faculty-action-btn">Back to Dashboard</button>
        </div>
      </header>

      <div className="faculty-page-body">
        <section className="faculty-hero">
          <div className="faculty-hero__primary">
            <span className="faculty-hero__eyebrow">Feedback Reports</span>
            <h2>Review published feedback with cleaner report cards.</h2>
            <p>
              Filter by academic year, semester and batch, then inspect response volumes, question distribution, and
              satisfaction strength without the old cramped card layout.
            </p>
            <div className="faculty-hero__meta">
              <span className="faculty-chip faculty-chip--teal">{academicYear || "All years"}</span>
              <span className="faculty-chip">{academicTerm || "All terms"}</span>
              <span className="faculty-chip">{semester || "Select semester"}</span>
              <span className="faculty-chip">{division || "All batches"}</span>
              <span className="faculty-chip">{visibleFeedbacks.length} report{visibleFeedbacks.length === 1 ? "" : "s"}</span>
            </div>
          </div>

          <aside className="faculty-hero__aside">
            <div className="faculty-mini-stat">
              <span>Published Reports</span>
              <strong>{visibleFeedbacks.length}</strong>
              <p>Only published faculty feedback appears in this reporting surface.</p>
            </div>
            <div className="faculty-mini-stat">
              <span>Best Use</span>
              <strong>Read trends</strong>
              <p>Pair this page with the tracker if you also need student-level completion follow-up.</p>
            </div>
          </aside>
        </section>

        <section className="faculty-surface view-feedback-filter-card">
          <div className="faculty-field-grid">
            {/* Academic Year filter */}
            <div className="faculty-field">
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

            <div className="faculty-field">
              <label>Academic Term</label>
              <select value={academicTerm} onChange={(e) => setAcademicTerm(e.target.value)}>
                <option value="">All Terms</option>
                {academicTerms.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="faculty-field">
              <label>Semester</label>
              <select value={semester} onChange={(event) => setSemester(event.target.value)}>
                {semesters.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div className="faculty-field">
              <label>Batch</label>
              <select value={division} onChange={(event) => setDivision(event.target.value)}>
                <option value="">All Batches</option>
                {divisions.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
          </div>
        </section>

        <section className="view-feedback-report-list">
          {loading ? (
            <>
              <SkeletonCard lines={3} />
              <SkeletonCard lines={3} />
              <SkeletonCard lines={3} />
            </>
          ) : visibleFeedbacks.length === 0 ? (
            <div className="faculty-empty-card">No published reports found for the selected criteria.</div>
          ) : visibleFeedbacks.map((feedback) => (
            <article key={feedback._id} className="report-card">
              <div className="report-card-header">
                <div>
                  <h3>{feedback.subject}</h3>
                  <p>{feedback.questions.length} questions</p>
                </div>
                <span className="responses-badge">{feedback.totalResponses} Responses</span>
              </div>

              <div className="report-meta-info">
                <span>{feedback.academicYear || "–"}</span>
                <span>{feedback.semester}</span>
                <span>{feedback.division}</span>
                <span>Satisfaction <strong>{calculateSatisfaction(feedback)}%</strong></span>
              </div>

              <div className="report-details">
                {feedback.questions.map((question, index) => (
                  <div key={index} className="stat-entry">
                    <div className="stat-entry__title">
                      <strong>{`Q${index + 1}`}</strong>
                      <span>{question.question}</span>
                    </div>
                    {question.type === "rating" ? (
                      <div className="bar-wrapper">
                        {[5, 4, 3, 2, 1].map((rating) => {
                          const count = question.stats?.[rating] || 0;
                          const percentage = (count / (feedback.totalResponses || 1)) * 100;
                          return (
                            <div
                              key={rating}
                              className="score-bar"
                              style={{
                                width: `${percentage}%`,
                                background: rating > 3 ? "#0f766e" : rating > 2 ? "#f59e0b" : "#ef4444"
                              }}
                              title={`${rating} stars: ${count}`}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-response-hint">Descriptive response field</div>
                    )}
                  </div>
                ))}
              </div>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
};

export default ViewFeedback;
