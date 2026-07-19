import React, { useEffect, useState } from "react";
import api from "../utils/api";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import { SkeletonCard, SkeletonTableRows } from "../components/Skeleton";
import { withMinimumDelay } from "../utils/withMinimumDelay";
import "./ViewFeedback.css";
import "./FacultyWorkspace.css";

const QuizAnalytics = () => {
  const navigate = useNavigate();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuiz, setSelectedQuiz] = useState("");
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!faculty || !faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
      return;
    }

    const fetchQuizzes = async () => {
      try {
        const response = await withMinimumDelay(api.get(`/api/quiz/faculty/${faculty.facultyId}`));
        setQuizzes(response.data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchQuizzes();
  }, [faculty.facultyId, navigate]);

  useEffect(() => {
    if (!selectedQuiz) return;

    const fetchResults = async () => {
      try {
        setLoading(true);
        const response = await withMinimumDelay(api.get(`/api/quiz/results/${selectedQuiz}`));
        setResults(response.data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchResults();
  }, [selectedQuiz]);

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>Quiz Analytics</strong>
            <span>Performance reports, class average, and per-student scores</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button onClick={() => navigate("/faculty/create-quiz")} className="faculty-secondary-btn">Create Quiz</button>
          <button onClick={() => navigate("/faculty/home")} className="faculty-action-btn">Back to Dashboard</button>
        </div>
      </header>

      <div className="faculty-page-body">
        <section className="faculty-hero">
          <div className="faculty-hero__primary">
            <span className="faculty-hero__eyebrow">Quiz Performance</span>
            <h2>Inspect class performance with a cleaner analytics surface.</h2>
            <p>
              Pick a published quiz, then review participant count, class average, and per-student
              score accuracy in one readable report.
            </p>
            <div className="faculty-hero__meta">
              <span className="faculty-chip faculty-chip--teal">{selectedQuiz ? "Quiz selected" : "Select a quiz"}</span>
              <span className="faculty-chip">{results?.analytics?.length || 0} students appeared</span>
              <span className="faculty-chip">{results?.subject || "Subject pending"}</span>
            </div>
          </div>

          <aside className="faculty-hero__aside">
            <div className="faculty-mini-stat">
              <span>Available Quizzes</span>
              <strong>{quizzes.length}</strong>
              <p>Published quiz records currently tied to your faculty account.</p>
            </div>
            <div className="faculty-mini-stat">
              <span>Class Average</span>
              <strong>{results ? `${Math.round(results.classAverage * 10) / 10}/${results.totalQuestions}` : "--"}</strong>
              <p>Updates after selecting a specific quiz assessment.</p>
            </div>
          </aside>
        </section>

        <section className="faculty-surface view-feedback-filter-card">
          <div className="faculty-field">
            <label>Select Quiz Assessment</label>
            <select value={selectedQuiz} onChange={(event) => setSelectedQuiz(event.target.value)}>
              <option value="">Select Quiz</option>
              {quizzes.map((quiz) => <option key={quiz._id} value={quiz._id}>{quiz.title} ({quiz.subject})</option>)}
            </select>
          </div>
        </section>

        {loading ? (
          <section className="faculty-surface">
            <SkeletonCard lines={2} />
            <div style={{ marginTop: "16px", ["--skeleton-columns"]: 4 }}>
              <SkeletonTableRows rows={5} columns={4} />
            </div>
          </section>
        ) : results ? (
          <section className="faculty-surface">
            <div className="report-card-header">
              <div>
                <h3>{results.quizTitle}</h3>
                <p>{results.subject}</p>
              </div>
              <span className="responses-badge">{results.analytics.length} Students Appeared</span>
            </div>

            <div className="report-meta-info">
              <span>Full Marks {results.totalQuestions}</span>
              <span>Class Average <strong>{Math.round(results.classAverage * 10) / 10} / {results.totalQuestions}</strong></span>
            </div>

            <div className="faculty-table-wrap">
              <table className="faculty-table">
                <thead>
                  <tr>
                    <th>Enrollment</th>
                    <th>Student</th>
                    <th>Score</th>
                    <th>Accuracy</th>
                  </tr>
                </thead>
                <tbody>
                  {results.analytics.map((item) => (
                    <tr key={item.enrollment}>
                      <td><strong>{item.enrollment}</strong></td>
                      <td>{item.name}</td>
                      <td>{item.score} / {item.total}</td>
                      <td>
                        <div className="bar-wrapper">
                          <div
                            className="score-bar"
                            style={{ width: `${(item.score / item.total) * 100}%`, background: "#0f766e" }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <div className="faculty-empty-card">Select an assessment to view detailed student scores.</div>
        )}
      </div>
    </div>
  );
};

export default QuizAnalytics;
