import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./FeedbackStatus.css";
import "../components/CommonNavbar.css";

const FeedbackStatus = () => {
  const navigate = useNavigate();
  const [feedbackType, setFeedbackType] = useState("indirect-attainment");
  const [semester, setSemester] = useState("");
  const [semesters, setSemesters] = useState([]);
  const [division, setDivision] = useState("");
  const [divisions, setDivisions] = useState([]);
  const [statusData, setStatusData] = useState({ students: [], subjects: [] });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchSems = async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/students/semesters");
        setSemesters(res.data);
        if (res.data.length > 0) setSemester(res.data[0]);
      } catch (e) { console.error(e); }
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
      } catch (e) { console.error(e); }
    };
    fetchDivs();
  }, [semester]);

  const fetchStatus = async () => {
    if (!semester || !division) return alert("Please select both Semester and Division");
    setLoading(true);
    try {
      const res = await axios.get("http://localhost:5000/api/feedback/status", {
        params: { semester: semester.includes("Sem") ? semester : `Sem ${semester}`, division, type: feedbackType }
      });
      setStatusData(res.data);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  return (
    <div className="faculty-internal-wrapper">
      <div className="common-navbar">
        <div className="nav-left">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} style={{ cursor: 'pointer' }} />
        </div>
        <div className="nav-center">
          <h3>Feedback Completion Status</h3>
        </div>
        <div className="nav-right">
          <button onClick={() => navigate("/faculty/home")} className="logout-btn">Back</button>
        </div>
      </div>

      <div className="feedback-status-container">
        <div className="filter-card">
          <div className="filter-inputs">
            <div className="filter-group">
              <label>Type</label>
              <select value={feedbackType} onChange={e => setFeedbackType(e.target.value)}>
                <option value="indirect-attainment">Indirect Attainment</option>
                <option value="faculty">Faculty Feedback</option>
              </select>
            </div>
            <div className="filter-group">
              <label>Semester</label>
              <select value={semester} onChange={e => setSemester(e.target.value)}>
                {semesters.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="filter-group">
              <label>Division</label>
              <select value={division} onChange={e => setDivision(e.target.value)} disabled={!semester}>
                <option value="">Select Division</option>
                {divisions.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>
          <button onClick={fetchStatus} className="status-fetch-btn">Check Status</button>
        </div>

        <div className="status-results-area">
          {loading ? (
            <div className="status-message">Fetching completion data...</div>
          ) : statusData.students.length > 0 ? (
            <div className="table-responsive">
              <table className="academic-status-table">
                <thead>
                  <tr>
                    <th>Enrollment No.</th>
                    <th>Student Name</th>
                    <th>Status</th>
                    <th>Pending Feedback</th>
                  </tr>
                </thead>
                <tbody>
                  {statusData.students.map(s => (
                    <tr key={s.enrollment}>
                      <td><strong>{s.enrollment}</strong></td>
                      <td>{s.name}</td>
                      <td>
                        <span className={`status-label ${s.isComplete ? 'complete' : 'pending'}`}>
                          {s.isComplete ? "Completed" : "Pending"}
                        </span>
                      </td>
                      <td>
                        <div className="pending-list">
                          {s.pendingSubjects.length > 0 ? s.pendingSubjects.map((sub, idx) => (
                            <span key={idx} className="pending-tag">{sub}</span>
                          )) : <span className="none-tag">None</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="status-message">Select criteria and click "Check Status" to view results.</div>
          )}
        </div>
      </div >
    </div >
  );
};

export default FeedbackStatus;
