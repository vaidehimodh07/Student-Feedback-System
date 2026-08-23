import React, { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import api from "../utils/api";
import { useNavigate, useLocation } from "react-router-dom";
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
    (stats[3] || 0) * 3 +
    (stats[2] || 0) * 2 +
    (stats[1] || 0) * 1;
  const totalResponses =
    (stats[3] || 0) +
    (stats[2] || 0) +
    (stats[1] || 0);

  return totalResponses > 0 ? (weightedScore / (totalResponses * 3)) * 100 : 0;
};

const IndirectAttainmentAnalytics = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");

  const urlParams = new URLSearchParams(location.search);
  const initialAcademicYear = urlParams.get("academicYear") || "";

  const [academicYear, setAcademicYear] = useState(initialAcademicYear);
  const [academicYears, setAcademicYears] = useState([]);
  const [academicTerm, setAcademicTerm] = useState("");
  const [semester, setSemester] = useState("");
  const [subject, setSubject] = useState("");
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  // Average CO Attainment (across subjects) filters
  const [avgResult, setAvgResult] = useState(null);
  const [avgLoading, setAvgLoading] = useState(false);

  const academicTerms = ["Odd", "Even"];

  useEffect(() => {
    if (!faculty || !faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
    }
  }, [faculty.facultyId, navigate]);

  // Load academic years
  useEffect(() => {
    api.get("/api/academic-years").then((res) => {
      setAcademicYears(res.data || []);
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
        const params = { semester: semParam, type: "indirect-attainment", status: "published" };
        if (academicYear) params.academicYear = academicYear;
        if (academicTerm) params.academicTerm = academicTerm;

        const response = await withMinimumDelay(
          api.get(`/api/feedback/faculty/${faculty.facultyId}`, { params })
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
  }, [semester, faculty.facultyId, academicYear, academicTerm]);

  const fetchAverageAttainment = async () => {
    if (!semester) {
      alert("Please select a semester first.");
      return;
    }

    try {
      setAvgLoading(true);
      const semParam = semester.includes("Sem") ? semester : `Sem ${semester}`;
      const params = {
        facultyId: faculty.facultyId,
        semester: semParam,
        type: "indirect-attainment"
      };
      if (academicYear) params.academicYear = academicYear;
      if (academicTerm) params.academicTerm = academicTerm;

      const response = await withMinimumDelay(
        api.get("/api/feedback/attainment/aggregate", { params })
      );
      setAvgResult(response.data);
    } catch (error) {
      console.error(error);
      alert("Failed to load average CO attainment.");
    } finally {
      setAvgLoading(false);
    }
  };

  const fetchAnalytics = async () => {
    if (!semester || !subject) {
      alert("Please select semester and subject.");
      return;
    }

    try {
      setLoading(true);
      const semParam = semester.includes("Sem") ? semester : `Sem ${semester}`;
      const params = { semester: semParam, subject, type: "indirect-attainment", status: "published" };
      if (academicYear) params.academicYear = academicYear;
      if (academicTerm) params.academicTerm = academicTerm;

      const response = await withMinimumDelay(
        api.get(`/api/feedback/faculty/${faculty.facultyId}`, { params })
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

  // ===== EXCEL DOWNLOAD =====
  const downloadExcel = () => {
    if (!analytics) {
      alert("Please generate a report first.");
      return;
    }
    setDownloading(true);
    try {
      const rows = analytics.questions.map((q, idx) => {
        const percentage = attainmentData.values[idx];
        const stats = q.stats || {};
        return {
          "Academic Year": analytics.academicYear || academicYear || "–",
          "Admission Year": analytics.admissionYear || "–",
          "Academic Term": analytics.academicTerm || "–",
          "Semester": analytics.semester || "–",
          "Batch": analytics.division || "–",
          "Subject": analytics.subject || "–",
          "CO #": `CO${idx + 1}`,
          "Course Outcome": q.question || "",
          "High (3)": stats[3] || 0,
          "Moderate (2)": stats[2] || 0,
          "Low (1)": stats[1] || 0,
          "Total Responses": analytics.totalResponses || 0,
          "Attainment %": parseFloat(percentage.toFixed(2)),
          "Status": percentage >= 70 ? "Achieved" : percentage >= 55 ? "Watchlist" : "Low"
        };
      });

      // Summary row
      rows.push({
        "Academic Year": analytics.academicYear || academicYear || "–",
        "Admission Year": analytics.admissionYear || "–",
        "Academic Term": analytics.academicTerm || "–",
        "Semester": analytics.semester || "–",
        "Batch": analytics.division || "–",
        "Subject": analytics.subject || "–",
        "CO #": "OVERALL",
        "Course Outcome": "Overall Attainment",
        "High (3)": "", "Moderate (2)": "", "Low (1)": "",
        "Total Responses": analytics.totalResponses || 0,
        "Attainment %": parseFloat(attainmentData.overall.toFixed(2)),
        "Status": attainmentData.overall >= 70 ? "Achieved" : attainmentData.overall >= 55 ? "Watchlist" : "Low"
      });

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "CO Attainment");

      const yearLabel = academicYear || "All";
      const semLabel = semester || "All";
      const subLabel = (analytics.subject || subject || "").replace(/\s+/g, "_");
      XLSX.writeFile(wb, `CO_Attainment_${yearLabel}_${semLabel}_${subLabel}.xlsx`);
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
            <strong>CO Attainment Analytics</strong>
            <span>Outcome trends and health distribution</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          {analytics && (
            <button onClick={downloadExcel} className="faculty-secondary-btn" disabled={downloading}>
              {downloading ? "Generating..." : "⬇ Download Excel"}
            </button>
          )}
          <button onClick={() => navigate("/faculty/create-feedback")} className="faculty-secondary-btn">Create Feedback</button>
          <button onClick={() => navigate("/faculty/home")} className="faculty-action-btn">Back to Dashboard</button>
        </div>
      </header>

      <div className="faculty-page-body analytics-container">
        <div className="filter-card">
          <div className="filter-inputs">
            {/* Academic Year filter */}
            <div className="filter-group">
              <label>Academic Year</label>
              <select value={academicYear} onChange={(e) => { setAcademicYear(e.target.value); setSubject(""); setAnalytics(null); }}>
                <option value="">All Years</option>
                {academicYears.map((yr) => (
                  <option key={yr.id} value={yr.year}>
                    {yr.year}{yr.is_current ? " (Current)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label>Academic Term</label>
              <select value={academicTerm} onChange={(e) => { setAcademicTerm(e.target.value); setSubject(""); setAnalytics(null); }}>
                <option value="">All Terms</option>
                {academicTerms.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>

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

        <div className="filter-card avg-attainment-filter">
          <div className="avg-attainment-filter__head">
            <h3>Average CO Attainment</h3>
            <p>Overall Attainment averaged across all subjects for the selected semester.</p>
          </div>
          <div className="filter-inputs">
            <div className="filter-group" style={{ flex: "0 0 auto", alignSelf: "flex-end" }}>
              <button onClick={fetchAverageAttainment} className="status-fetch-btn" disabled={avgLoading}>
                {avgLoading ? "Calculating..." : "Calculate Average"}
              </button>
            </div>
          </div>
        </div>

        {avgResult && (
          <div className="analytics-dashboard avg-attainment-result">
            <div className="stats-row">
              <div className="stat-box teal">
                <span className="stat-label">Average CO Attainment</span>
                <span className="stat-value">{avgResult.averageOverall.toFixed(1)}%</span>
                <p className="stat-sub">{avgResult.withData} subject form(s) averaged</p>
              </div>
              <div className="stat-box">
                <span className="stat-label">Semester</span>
                <span className="stat-value">{semester || "All"}</span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Academic Year</span>
                <span className="stat-value">{academicYear || "All"}</span>
              </div>
            </div>
            <div className="chart-item card" style={{ marginTop: "16px" }}>
              <h3>Per-Subject Overall Attainment (%)</h3>
              <div style={{ display: "grid", gap: "12px" }}>
                {avgResult.forms.filter((f) => f.values.length > 0).map((f) => (
                  <div key={f._id} className="co-breakdown-row">
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", alignItems: "center" }}>
                      <div>
                        <strong>{f.subject}</strong>
                        <p style={{ margin: "6px 0 0", color: "#64748b" }}>
                          {f.academicYear || "No year"} · {f.semester} · {f.division || "All"} · {f.totalResponses} response(s)
                        </p>
                      </div>
                      <strong style={{ color: f.overall >= 70 ? "#0f766e" : f.overall >= 55 ? "#b45309" : "#b91c1c" }}>
                        {f.overall.toFixed(1)}%
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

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
                <span className="stat-label">Academic Year</span>
                <span className="stat-value">{analytics.academicYear || academicYear || "–"}</span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Batch</span>
                <span className="stat-value">{analytics.admissionYear || "–"}</span>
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
