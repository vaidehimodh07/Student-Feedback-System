import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./FeedbackStatus.css";
import "../components/CommonNavbar.css";

const FeedbackStatus = () => {
  const navigate = useNavigate();
  const [feedbackType, setFeedbackType] = useState("indirect-attainment");
  const [academicTerm, setAcademicTerm] = useState("");
  const [semester, setSemester] = useState("");
  const [semesters, setSemesters] = useState([]);
  const [className, setClassName] = useState("");
  const [statusData, setStatusData] = useState({ students: [], subjects: [] });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchSems = async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/students/semesters");
        setSemesters(res.data);
      } catch (e) { console.error(e); }
    };
    fetchSems();
  }, []);


  // Filter semesters based on academic term
  const getFilteredSemesters = () => {
    if (!academicTerm) return [];
    if (academicTerm === "Odd") return ["1", "3", "5"];
    if (academicTerm === "Even") return ["2", "4", "6"];
    return [];
  };

  // Generate class options based on semester (e.g. Sem 6 -> 61, 62, 63)
  const getClassOptions = () => {
    if (!semester) return [];
    const semNum = semester.replace("Sem ", "");
    return [`${semNum}1`, `${semNum}2`, `${semNum}3`];
  };

  const fetchStatus = async () => {
    if (!feedbackType || !academicTerm || !semester || !className) {
      return alert("Please select all fields: Type, Term, Semester, and Class");
    }
    setLoading(true);
    setStatusData({ students: [], subjects: [] }); // Clear previous data while fetching
    try {
      const res = await axios.get("http://localhost:5000/api/feedback/status", {
        params: {
          semester: semester.includes("Sem") ? semester : `Sem ${semester}`,
          type: feedbackType,
          division: className // Use division param for backend compatibility
        }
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
              <select value={feedbackType} onChange={e => {
                setFeedbackType(e.target.value);
                // Reset subsequent fields on change
                setAcademicTerm("");
                setSemester("");
                setClassName("");
                setStatusData({ students: [], subjects: [] });
              }}>
                <option value="indirect-attainment">Indirect Attainment</option>
                <option value="faculty">Faculty Feedback</option>
              </select>
            </div>
            <div className="filter-group">
              <label>Academic Term</label>
              <select value={academicTerm} onChange={e => {
                setAcademicTerm(e.target.value);
                setSemester("");
                setClassName("");
                setStatusData({ students: [], subjects: [] });
              }}>
                <option value="">Select Term</option>
                <option value="Odd">Odd</option>
                <option value="Even">Even</option>
              </select>
            </div>
            <div className="filter-group">
              <label>Semester</label>
              <select value={semester} onChange={e => {
                setSemester(e.target.value);
                setClassName("");
                setStatusData({ students: [], subjects: [] });
              }} disabled={!academicTerm}>
                <option value="">Select Semester</option>
                {getFilteredSemesters().map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="filter-group">
              <label>Class</label>
              <select value={className} onChange={e => {
                setClassName(e.target.value);
                setStatusData({ students: [], subjects: [] });
              }} disabled={!semester}>
                <option value="">Select Class</option>
                {getClassOptions().map(c => <option key={c} value={c}>{c}</option>)}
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
                        {feedbackType === "indirect-attainment" ? (
                          <div className="pending-list">
                            {s.pendingSubjects.length > 0 ? s.pendingSubjects.map((sub, idx) => (
                              <span key={idx} className="pending-tag">{sub}</span>
                            )) : <span className="none-tag">None</span>}
                          </div>
                        ) : (
                          <div className="pending-list">
                            {/* For Faculty Feedback, we just show status, no subject breakdown per requirement */}
                            <span className="none-tag">-</span>
                          </div>
                        )}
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
