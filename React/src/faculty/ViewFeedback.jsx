import React, { useEffect, useState } from "react";
import api from "../utils/api";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import { SkeletonCard } from "../components/Skeleton";
import { withMinimumDelay } from "../utils/withMinimumDelay";
import "./ViewFeedback.css";
import "./FacultyWorkspace.css";

const ViewFeedback = () => {
  const navigate = useNavigate();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
  const [feedbacks, setFeedbacks] = useState([]);
  const [semester, setSemester] = useState("");
  const [semesters, setSemesters] = useState([]);
  const [division, setDivision] = useState("");
  const [divisions, setDivisions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!faculty || !faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
    }
  }, [faculty.facultyId, navigate]);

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
        const response = await withMinimumDelay(
          api.get(`/api/feedback/faculty/${faculty.facultyId}`, {
            params: { semester: semesterParam, status: "published", type: "faculty" }
          })
        );
        setFeedbacks(response.data);
      } catch (_) {
        // ignore
      } finally {
        setLoading(false);
      }
    };

    fetchFeedbacks();
  }, [semester, faculty.facultyId]);

  const calculateSatisfaction = (feedback) => {
    if (!feedback.totalResponses) return 0;

    let totalScore = 0;
    let totalWeights = 0;
    feedback.questions
      .filter((question) => question.type === "rating")
      .forEach((question) => {
        const stats = question.stats || {};
        const weighted =
          (stats[5] || 0) * 5 +
          (stats[4] || 0) * 4 +
          (stats[3] || 0) * 3 +
          (stats[2] || 0) * 2 +
          (stats[1] || 0);
        const votes =
          (stats[5] || 0) +
          (stats[4] || 0) +
          (stats[3] || 0) +
          (stats[2] || 0) +
          (stats[1] || 0);

        totalScore += weighted;
        totalWeights += votes;
      });

    return totalWeights > 0 ? Math.round((totalScore / (totalWeights * 5)) * 100) : 0;
  };

  const visibleFeedbacks = division ? feedbacks.filter((item) => item.division === division) : feedbacks;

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
              Filter by semester and division, then inspect response volumes, question distribution, and
              satisfaction strength without the old cramped card layout.
            </p>
            <div className="faculty-hero__meta">
              <span className="faculty-chip faculty-chip--teal">{semester || "Select semester"}</span>
              <span className="faculty-chip">{division || "All divisions"}</span>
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
            <div className="faculty-field">
              <label>Semester</label>
              <select value={semester} onChange={(event) => setSemester(event.target.value)}>
                {semesters.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div className="faculty-field">
              <label>Division</label>
              <select value={division} onChange={(event) => setDivision(event.target.value)}>
                <option value="">All Divisions</option>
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
