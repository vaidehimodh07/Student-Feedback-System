import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from "chart.js";
import rcti from "../assets/rcti.png";
import "./ViewFeedback.css";
import "../components/CommonNavbar.css";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const ViewFeedback = () => {
  const navigate = useNavigate();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
  const [feedbacks, setFeedbacks] = useState([]);
  const [academicTerm, setAcademicTerm] = useState("");
  const [semester, setSemester] = useState("");
  const [semesters, setSemesters] = useState([]);
  const [className, setClassName] = useState("");

  useEffect(() => {
    const fetchSems = async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/students/semesters");
        setSemesters(res.data);
        if (res.data.length > 0) setSemester(res.data[0]);
      } catch (_) { /* ignore */ }
    };
    fetchSems();
  }, []);

  useEffect(() => {
    if (!semester) return;
    const fetchFbs = async () => {
      try {
        const semParam = semester.includes("Sem") ? semester : `Sem ${semester}`;
        const params = { semester: semParam, status: "published", type: "faculty" };
        if (className) params.division = className; // Map className to division for backend compatibility

        const res = await axios.get(`http://localhost:5000/api/feedback/faculty/${faculty.facultyId}`, { params });
        setFeedbacks(res.data);
      } catch (_) { /* ignore */ }
    };
    fetchFbs();
  }, [semester, className, faculty.facultyId]);

  // Filter semesters based on academic term
  const getFilteredSemesters = () => {
    if (!academicTerm) return ["1", "2", "3", "4", "5", "6"];
    if (academicTerm === "Odd") return ["1", "3", "5"];
    if (academicTerm === "Even") return ["2", "4", "6"];
    return ["1", "2", "3", "4", "5", "6"];
  };

  // Generate class options based on semester (e.g. Sem 6 -> 61, 62, 63)
  const getClassOptions = () => {
    if (!semester) return [];
    // Handle both "Sem 6" and "6" formats
    const semNum = semester.replace("Sem ", "");
    return [`${semNum}1`, `${semNum}2`, `${semNum}3`];
  };

  const calculateSatisfaction = (fb) => {
    if (!fb.totalResponses) return 0;
    let totalScore = 0;
    let totalWeights = 0;
    fb.questions.filter(q => q.type === "rating").forEach(q => {
      const sum = (q.stats[3] * 3) + (q.stats[2] * 2) + (q.stats[1] * 1);
      const weight = (q.stats[3] + q.stats[2] + q.stats[1]);
      totalScore += sum;
      totalWeights += weight;
    });
    return totalWeights > 0 ? Math.round((totalScore / (totalWeights * 3)) * 100) : 0;
  };

  const handleExcelDownload = async () => {
    try {
      const semParam = semester.includes("Sem") ? semester : `Sem ${semester}`;
      const params = {
        facultyId: faculty.facultyId,
        semester: semParam,
        type: "faculty"
      };
      if (className) params.division = className;

      const res = await axios.get("http://localhost:5000/api/feedback/export/view-feedback", { params });
      const exportData = res.data;

      if (exportData.length === 0) {
        alert("No data to export");
        return;
      }

      // Create Excel workbook
      const wb = XLSX.utils.book_new();

      exportData.forEach(fb => {
        const wsData = [
          ["Subject", fb.subject],
          ["Semester", fb.semester],
          ["Class", fb.division], // Display stored division/class 
          ["Admission Year", fb.admissionYear],
          ["Academic Term", fb.academicTerm],
          ["Total Responses", fb.totalResponses],
          ["Overall Satisfaction", fb.overallSatisfaction],
          [],
          ["Q#", "Question", "Rating 1", "Rating 2", "Rating 3", "Average"],
        ];

        fb.questions.forEach(q => {
          wsData.push([
            q.questionNumber,
            q.question,
            q.rating1Count,
            q.rating2Count,
            q.rating3Count,
            q.averageRating
          ]);
        });

        const ws = XLSX.utils.aoa_to_sheet(wsData);
        const sheetName = fb.subject.substring(0, 30); // Excel has 31 char limit
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      });

      XLSX.writeFile(wb, `Feedback_Report_${semester}_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      console.error(err);
      alert("Error downloading Excel file");
    }
  };

  const renderChart = (fb) => {
    const labels = fb.questions
      .filter(q => q.type === "rating")
      .map((_, i) => `Q${i + 1}`);

    const data = {
      labels,
      datasets: [
        {
          label: "Rating 3",
          data: fb.questions.filter(q => q.type === "rating").map(q => q.stats[3] || 0),
          backgroundColor: "#10b981",
        },
        {
          label: "Rating 2",
          data: fb.questions.filter(q => q.type === "rating").map(q => q.stats[2] || 0),
          backgroundColor: "#f59e0b",
        },
        {
          label: "Rating 1",
          data: fb.questions.filter(q => q.type === "rating").map(q => q.stats[1] || 0),
          backgroundColor: "#ef4444",
        },
      ],
    };

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { stacked: true },
        y: { stacked: true, beginAtZero: true }
      },
      plugins: {
        legend: { position: "top" },
        title: { display: true, text: "Rating Distribution" }
      }
    };

    return <Bar data={data} options={options} />;
  };

  return (
    <div className="faculty-internal-wrapper">
      <div className="common-navbar">
        <div className="nav-left">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} style={{ cursor: 'pointer' }} />
        </div>
        <div className="nav-center">
          <h3>View Feedback Reports</h3>
        </div>
        <div className="nav-right">
          <button onClick={() => navigate("/faculty/home")} className="logout-btn">Back</button>
        </div>
      </div>

      <div className="view-feedback-container">
        <div className="filter-section-row">
          <div className="filter-item">
            <label>Academic Term</label>
            <select value={academicTerm} onChange={e => setAcademicTerm(e.target.value)}>
              <option value="">All Terms</option>
              <option value="Odd">Odd</option>
              <option value="Even">Even</option>
            </select>
          </div>
          <div className="filter-item">
            <label>Semester</label>
            <select value={semester} onChange={e => { setSemester(e.target.value); setClassName(""); }}>
              {getFilteredSemesters().map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="filter-item">
            <label>Class</label>
            <select value={className} onChange={e => setClassName(e.target.value)} disabled={!semester}>
              <option value="">All Classes</option>
              {getClassOptions().map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="filter-item">
            <button onClick={handleExcelDownload} className="logout-btn" style={{ marginTop: '20px' }}>
              Download Excel
            </button>
          </div>
        </div>

        <div className="feedback-list">
          {feedbacks.length === 0 ? (
            <div className="empty-state">No published reports found for the selected criteria.</div>
          ) : feedbacks.map(fb => (
            <div key={fb._id} className="report-card">
              <div className="report-card-header">
                <h3>{fb.subject}</h3>
                <span className="responses-badge">{fb.totalResponses} Responses</span>
              </div>
              <div className="report-meta-info">
                <span>Semester: {fb.semester}</span>
                <span>Division: {fb.division}</span>
                <span>Satisfaction Index: <strong>{calculateSatisfaction(fb)}%</strong></span>
              </div>

              <div className="chart-section" style={{ height: "250px", marginTop: "15px", marginBottom: "15px" }}>
                {renderChart(fb)}
              </div>

              <div className="report-details">
                {fb.questions.map((q, i) => (
                  <div key={i} className="stat-entry">
                    <p className="q-text"><strong>Q{i + 1}:</strong> {q.question}</p>
                    {q.type === "rating" ? (
                      <div className="bar-wrapper">
                        {[3, 2, 1].map(r => {
                          const count = q.stats[r] || 0;
                          const pct = (count / (fb.totalResponses || 1)) * 100;
                          return (
                            <div key={r} style={{ width: `${pct}%`, background: r > 2 ? "#10b981" : r > 1 ? "#f59e0b" : "#ef4444" }} className="score-bar" title={`Rating ${r}: ${count}`}></div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-response-hint">Descriptive Feedback</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div >
    </div >
  );
};

export default ViewFeedback;
