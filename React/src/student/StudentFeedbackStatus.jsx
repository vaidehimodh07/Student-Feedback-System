import React, { useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import * as XLSX from "xlsx";
import rcti from "../assets/rcti.png";
import { SkeletonBlock, SkeletonTableRows } from "../components/Skeleton";
import { withMinimumDelay } from "../utils/withMinimumDelay";
import "./StudentFeedbackStatus.css";

const StudentFeedbackStatus = () => {
  const navigate = useNavigate();
  const student = JSON.parse(localStorage.getItem("student") || "null");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusData, setStatusData] = useState(null);
  const fetchAttempted = useRef(false);

  useEffect(() => {
    if (!student) {
      navigate("/student-login");
      return;
    }

    if (fetchAttempted.current) return;
    fetchAttempted.current = true;

    const fetchStatus = async () => {
      try {
        setLoading(true);

        const semester = student.semester?.match(/\d/)?.[0] || student.semester;
        const division = student.className || student.semester;
        const params = new URLSearchParams({
          studentId: student._id,
          semester,
          division
        });

        const response = await withMinimumDelay(
          api.get(`/api/feedback/student-status?${params.toString()}`)
        );
        setStatusData(response.data);
        setError("");
      } catch (requestError) {
        setError("Failed to load your submission summary.");
      } finally {
        setLoading(false);
      }
    };

    fetchStatus();
  }, [navigate, student]);

  const activityRows = useMemo(() => {
    if (!statusData) return [];

    return [
      ...(statusData.indirectAttainment || []).map((item) => ({
        type: "CO Feedback",
        title: item.subject,
        status: item.status
      })),
      ...(statusData.facultyFeedback || []).map((item) => ({
        type: "Faculty Feedback",
        title: item.subject,
        status: item.status
      })),
      ...(statusData.quizzes || []).map((item) => ({
        type: "Quiz",
        title: item.title,
        status: item.status,
        score: item.score,
        total: item.total
      }))
    ];
  }, [statusData]);

  const handleDownload = async () => {
    try {
      const response = await api.get(`/api/feedback/student-responses?studentId=${student._id}`);
      console.log("[Export] Response:", response.data);
      
      if (!response.data || !response.data.length) {
        alert("No responses found to export.");
        return;
      }

      const rows = [];
      response.data.forEach((item) => {
        item.Data.forEach((entry) => {
          rows.push({
            Type: item.Type,
            Subject: item.Subject,
            Semester: item.Semester,
            Question: entry.Question,
            Response: entry.Answer
          });
        });
      });

      console.log("[Export] Rows:", rows.length);

      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Submission Report");
      XLSX.utils.writeFile(workbook, `Submission_Report_${student.enrollment}.xlsx`);
      alert("Report exported successfully!");
    } catch (downloadError) {
      console.error("[Export] Error:", downloadError);
      alert("Failed to export your submission report: " + (downloadError.message || downloadError.response?.data?.error));
    }
  };

  if (!student) return null;

  const summaryCards = [
    {
      label: "CO Feedback",
      done: statusData?.summary?.indirectAttainment?.completed || 0,
      total: statusData?.summary?.indirectAttainment?.total || 0,
      tone: "cyan"
    },
    {
      label: "Faculty Feedback",
      done: statusData?.summary?.facultyFeedback?.completed || 0,
      total: statusData?.summary?.facultyFeedback?.total || 0,
      tone: "indigo"
    },
    {
      label: "Quizzes",
      done: statusData?.summary?.quizzes?.completed || 0,
      total: statusData?.summary?.quizzes?.total || 0,
      tone: "amber"
    }
  ];

  return (
    <div className="student-status-shell">
      <header className="student-status-topbar">
        <div className="student-status-brand">
          <img src={rcti} alt="RCTI logo" />
          <div>
            <strong>Submission Status</strong>
            <span>{student.name} • {student.enrollment}</span>
          </div>
        </div>

        <div className="student-status-actions">
          <button className="student-status-ghost" onClick={() => navigate("/student/home")}>
            Dashboard
          </button>
          <button className="student-status-dark" onClick={handleDownload}>
            Export Report
          </button>
        </div>
      </header>

      <section className="student-status-hero">
        <div>
          <p className="student-status-kicker">Academic activity overview</p>
          <h1>See what is done, pending, and scored.</h1>
          <p>
            Completed activities stay recorded here so you can confirm progress without reopening every screen.
          </p>
        </div>
        <div className="student-status-summary-grid">
          {loading ? (
            <>
              <div className="student-status-summary student-status-summary--cyan"><SkeletonBlock className="student-status-skeleton-stat" /></div>
              <div className="student-status-summary student-status-summary--indigo"><SkeletonBlock className="student-status-skeleton-stat" /></div>
              <div className="student-status-summary student-status-summary--amber"><SkeletonBlock className="student-status-skeleton-stat" /></div>
            </>
          ) : summaryCards.map((card) => (
            <div key={card.label} className={`student-status-summary student-status-summary--${card.tone}`}>
              <span>{card.label}</span>
              <strong>{card.done}/{card.total}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="student-status-board">
        {loading ? (
          <div className="student-status-skeleton-wrap">
            <SkeletonTableRows rows={5} columns={4} />
          </div>
        ) : error ? (
          <div className="student-status-empty">{error}</div>
        ) : (
          <>
            <div className="student-status-table-wrap">
              <table className="student-status-table">
                <thead>
                  <tr>
                    <th>Activity</th>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {activityRows.map((row) => (
                    <tr key={`${row.type}-${row.title}`}>
                      <td>{row.type}</td>
                      <td>{row.title}</td>
                      <td>
                        <span className={`student-status-pill student-status-pill--${row.status}`}>
                          {row.status}
                        </span>
                      </td>
                      <td>{row.score !== undefined && row.score !== null ? `${row.score}/${row.total}` : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!activityRows.length ? (
              <div className="student-status-empty">No activities are assigned yet.</div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
};

export default StudentFeedbackStatus;
