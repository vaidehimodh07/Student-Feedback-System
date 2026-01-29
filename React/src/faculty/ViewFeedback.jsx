import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./ViewFeedback.css";
import "../components/CommonNavbar.css";

const ViewFeedback = () => {
  const navigate = useNavigate();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
  const [feedbacks, setFeedbacks] = useState([]);
  const [semester, setSemester] = useState("");
  const [semesters, setSemesters] = useState([]);
  const [division, setDivision] = useState("");
  const [divisions, setDivisions] = useState([]);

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
    const fetchDivs = async () => {
      try {
        const res = await axios.get(`http://localhost:5000/api/students/classes?semester=${semester}`);
        setDivisions(res.data);
        setDivision("");
      } catch (_) { /* ignore */ }
    };
    fetchDivs();
  }, [semester]);

  useEffect(() => {
    if (!semester) return;
    const fetchFbs = async () => {
      try {
        const semParam = semester.includes("Sem") ? semester : `Sem ${semester}`;
        const res = await axios.get(`http://localhost:5000/api/feedback/faculty/${faculty.facultyId}`, {
          params: { semester: semParam, status: "published", type: "faculty" }
        });
        setFeedbacks(res.data);
      } catch (_) { /* ignore */ }
    };
    fetchFbs();
  }, [semester, faculty.facultyId]);

  const calculateSatisfaction = (fb) => {
    if (!fb.totalResponses) return 0;
    let totalScore = 0;
    let totalWeights = 0;
    fb.questions.filter(q => q.type === "rating").forEach(q => {
      const sum = (q.stats[5] * 5) + (q.stats[4] * 4) + (q.stats[3] * 3) + (q.stats[2] * 2) + (q.stats[1] * 1);
      const weight = (q.stats[5] + q.stats[4] + q.stats[3] + q.stats[2] + q.stats[1]);
      totalScore += sum;
      totalWeights += weight;
    });
    return totalWeights > 0 ? Math.round((totalScore / (totalWeights * 5)) * 100) : 0;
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
            <label>Semester</label>
            <select value={semester} onChange={e => setSemester(e.target.value)}>
              {semesters.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="filter-item">
            <label>Division</label>
            <select value={division} onChange={e => setDivision(e.target.value)}>
              <option value="">All Divisions</option>
              {divisions.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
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

              <div className="report-details">
                {fb.questions.map((q, i) => (
                  <div key={i} className="stat-entry">
                    <p className="q-text"><strong>Q{i + 1}:</strong> {q.question}</p>
                    {q.type === "rating" ? (
                      <div className="bar-wrapper">
                        {[5, 4, 3, 2, 1].map(r => {
                          const count = q.stats[r] || 0;
                          const pct = (count / (fb.totalResponses || 1)) * 100;
                          return (
                            <div key={r} style={{ width: `${pct}%`, background: r > 3 ? "#10b981" : r > 2 ? "#f59e0b" : "#ef4444" }} className="score-bar" title={`${r} Stars: ${count}`}></div>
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
