import React, { useEffect, useMemo, useState } from "react";
import api from "../utils/api";
import { useNavigate } from "react-router-dom";
import { Pie, Bar } from "react-chartjs-2";
import rcti from "../assets/rcti.png";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title
} from "chart.js";
import { SkeletonCard } from "../components/Skeleton";
import { withMinimumDelay } from "../utils/withMinimumDelay";
import "./FeedbackAnalytics.css";
import "./FacultyWorkspace.css";

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

const getAttainmentPercentage = (question) => {
  const stats = question.stats || {};
  const weightedScore =
    (stats[5] || 0) * 5 +
    (stats[4] || 0) * 4 +
    (stats[3] || 0) * 3 +
    (stats[2] || 0) * 2 +
    (stats[1] || 0) * 1;
  const totalResponses =
    (stats[5] || 0) +
    (stats[4] || 0) +
    (stats[3] || 0) +
    (stats[2] || 0) +
    (stats[1] || 0);

  return totalResponses > 0 ? (weightedScore / (totalResponses * 5)) * 100 : 0;
};

const IndirectAttainmentAnalytics = () => {
  const navigate = useNavigate();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
  const [semester, setSemester] = useState("");
  const [subject, setSubject] = useState("");
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [analytics, setAnalytics] = useState(null);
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
        if (response.data.length > 0) setSemester(response.data[0]);
      } catch (error) {
        console.error(error);
      }
    };

    fetchSemesters();
  }, []);

  useEffect(() => {
    if (!semester) return;

    const fetchSubjects = async () => {
      try {
        const semParam = semester.includes("Sem") ? semester : `Sem ${semester}`;
        const response = await withMinimumDelay(
          api.get(`/api/feedback/faculty/${faculty.facultyId}`, {
            params: { semester: semParam, type: "indirect-attainment", status: "published" }
          })
        );
        setSubjects([...new Set(response.data.map((item) => item.subject))]);
        setSubject("");
        setAnalytics(null);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchSubjects();
  }, [semester, faculty.facultyId]);

  const fetchAnalytics = async () => {
    if (!semester || !subject) {
      alert("Please select semester and subject.");
      return;
    }

    try {
      setLoading(true);
      const semParam = semester.includes("Sem") ? semester : `Sem ${semester}`;
      const response = await withMinimumDelay(
        api.get(`/api/feedback/faculty/${faculty.facultyId}`, {
          params: { semester: semParam, subject, type: "indirect-attainment", status: "published" }
        })
      );
      setAnalytics(response.data[0] || null);
    } catch (error) {
      console.error(error);
      alert("Failed to load attainment analytics.");
    } finally {
      setLoading(false);
    }
  };

  const attainmentData = useMemo(() => {
    const values = analytics?.questions?.map((question) => getAttainmentPercentage(question)) || [];
    const overall = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

    return {
      values,
      overall,
      achieved: values.filter((value) => value >= 70).length,
      watchlist: values.filter((value) => value >= 55 && value < 70).length,
      low: values.filter((value) => value < 55).length
    };
  }, [analytics]);

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>CO Attainment Analytics</strong>
            <span>Outcome trends and health distribution</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button onClick={() => navigate("/faculty/create-feedback")} className="faculty-secondary-btn">Create Feedback</button>
          <button onClick={() => navigate("/faculty/home")} className="faculty-action-btn">Back to Dashboard</button>
        </div>
      </header>

      <div className="faculty-page-body analytics-container">
        <div className="filter-card">
          <div className="filter-inputs">
            <div className="filter-group">
              <label>Semester</label>
              <select value={semester} onChange={(event) => setSemester(event.target.value)}>
                <option value="">Select Semester</option>
                {semesters.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label>Subject</label>
              <select value={subject} onChange={(event) => setSubject(event.target.value)} disabled={!semester}>
                <option value="">Select Subject</option>
                {subjects.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
          </div>
          <button onClick={fetchAnalytics} className="status-fetch-btn">Generate Report</button>
        </div>

        {loading ? (
          <div className="analytics-dashboard">
            <div className="stats-row">
              <SkeletonCard lines={1} />
              <SkeletonCard lines={1} />
              <SkeletonCard lines={1} />
              <SkeletonCard lines={1} />
            </div>
            <div className="charts-grid">
              <SkeletonCard lines={2} />
              <SkeletonCard lines={2} />
            </div>
          </div>
        ) : analytics ? (
          <div className="analytics-dashboard">
            <div className="stats-row">
              <div className="stat-box">
                <span className="stat-label">Subject</span>
                <span className="stat-value">{analytics.subject}</span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Responses</span>
                <span className="stat-value">{analytics.totalResponses}</span>
              </div>
              <div className="stat-box teal">
                <span className="stat-label">Batch</span>
                <span className="stat-value">{analytics.admissionYear}</span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Overall Attainment</span>
                <span className="stat-value">{attainmentData.overall.toFixed(1)}%</span>
              </div>
            </div>

            <div className="charts-grid">
              <div className="chart-item card">
                <h3>Course Outcome Attainment (%)</h3>
                <div style={{ height: "300px" }}>
                  <Bar
                    data={{
                      labels: analytics.questions.map((_, index) => `CO${index + 1}`),
                      datasets: [
                        {
                          label: "Attainment %",
                          data: attainmentData.values,
                          backgroundColor: "#0f766e"
                        }
                      ]
                    }}
                    options={{ maintainAspectRatio: false }}
                  />
                </div>
              </div>

              <div className="chart-item card">
                <h3>CO Health Distribution</h3>
                <div style={{ height: "300px" }}>
                  <Pie
                    data={{
                      labels: ["Achieved (>=70%)", "Watchlist (55-69%)", "Low (<55%)"],
                      datasets: [
                        {
                          data: [attainmentData.achieved, attainmentData.watchlist, attainmentData.low],
                          backgroundColor: ["#10b981", "#f59e0b", "#ef4444"]
                        }
                      ]
                    }}
                    options={{ maintainAspectRatio: false }}
                  />
                </div>
              </div>
            </div>

            <div className="chart-item card" style={{ marginTop: "0" }}>
              <h3>Outcome Breakdown</h3>
              <div style={{ display: "grid", gap: "12px" }}>
                {analytics.questions.map((question, index) => {
                  const percentage = attainmentData.values[index];
                  return (
                    <div key={index} className="co-breakdown-row">
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "center" }}>
                        <div>
                          <strong>{`CO${index + 1}`}</strong>
                          <p style={{ margin: "6px 0 0", color: "#64748b" }}>{question.question}</p>
                        </div>
                        <strong
                          style={{
                            color:
                              percentage >= 70 ? "#0f766e" : percentage >= 55 ? "#b45309" : "#b91c1c"
                          }}
                        >
                          {percentage.toFixed(1)}%
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="empty-state-card">
            Please select a subject to view its CO attainment analysis.
          </div>
        )}
      </div>
    </div>
  );
};

export default IndirectAttainmentAnalytics;
