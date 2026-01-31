import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import * as XLSX from "xlsx";
import rcti from "../assets/rcti.png";
import "./StudentFeedbackStatus.css";
import "../components/CommonNavbar.css";

const StudentFeedbackStatus = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [statusData, setStatusData] = useState(null);

    const student = JSON.parse(localStorage.getItem("student"));

    // 🔐 PROTECT ROUTE
    useEffect(() => {
        const studentData = localStorage.getItem("student");
        if (!studentData || studentData === "undefined") {
            navigate("/student-login");
        }
    }, [navigate]);

    // 📊 FETCH STATUS DATA
    useEffect(() => {
        if (student?._id && student?.semester) {
            const fetchStatus = async () => {
                try {
                    setLoading(true);
                    const semNum = student.semester.match(/\d/)?.[0] || student.semester;
                    const res = await axios.get(
                        `http://localhost:5000/api/feedback/student-status?studentId=${student._id}&semester=${semNum}&division=${student.className || student.division || ""}`
                    );
                    setStatusData(res.data);
                    setError(null);
                } catch (err) {
                    console.error("Error fetching feedback status:", err);
                    setError("Failed to load feedback status. Please try again.");
                } finally {
                    setLoading(false);
                }
            };
            fetchStatus();
        }
    }, [student?._id, student?.semester]);

    // 🚪 LOGOUT
    const handleLogout = () => {
        if (window.confirm("Are you really want to logout?")) {
            localStorage.removeItem("student");
            navigate("/student-login");
        }
    };

    const handleDownload = async () => {
        try {
            const res = await axios.get(`http://localhost:5000/api/feedback/student-responses?studentId=${student._id}`);
            const data = res.data;

            if (data.length === 0) {
                alert("No responses found to download.");
                return;
            }

            // Flatten data for Excel
            const rows = [];
            data.forEach(item => {
                item.Data.forEach(q => {
                    rows.push({
                        Subject: item.Subject,
                        Semester: item.Semester,
                        Question: q.Question,
                        Response: q.Answer
                    });
                });
            });

            const worksheet = XLSX.utils.json_to_sheet(rows);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "My Feedback Responses");
            XLSX.utils.writeFile(workbook, `Feedback_Responses_${student.enrollment}.xlsx`);

        } catch (err) {
            console.error("Download error:", err);
            alert("Failed to download responses.");
        }
    };

    // Render status badge
    const StatusBadge = ({ status }) => (
        <span className={`status-badge ${status}`}>
            {status === "completed" ? "✅ Completed" : "⏳ Pending"}
        </span>
    );

    return (
        <div className="student-home-wrapper">
            <div className="student-modern-nav">
                <div className="nav-brand">
                    <img src={rcti} alt="College Logo" />
                    <div>
                        <h1>Activity Center</h1>
                        <span>Submission Tracker</span>
                    </div>
                </div>

                <div className="nav-user-ctrl">
                    <button className="back-btn-modern" onClick={() => navigate("/student/home")}>
                        Home
                    </button>
                    <button className="logout-icon-btn" onClick={handleLogout} title="Logout">
                        🚪
                    </button>
                </div>
            </div>

            <div className="welcome-hero">
                <h2>Submission Progress 📈</h2>
                <p>Monitor your feedback completions and upcoming assessments.</p>
            </div>

            <div className="feedback-status-container">
                {loading ? (
                    <div className="empty-state-modern">
                        <div className="illustration">⏳</div>
                        <h3>Analyzing Status...</h3>
                        <p>Fecthing your submission records from the secure vault.</p>
                    </div>
                ) : error ? (
                    <div className="error-message">{error}</div>
                ) : (
                    <>
                        <div className="status-grid-modern">
                            {/* INDIRECT ATTAINMENT */}
                            <div className="status-group-card">
                                <div className="group-header">
                                    <div className="header-icon cyan">📝</div>
                                    <div className="header-info">
                                        <h4>General Feedback</h4>
                                        <span>Indirect Attainment Tracking</span>
                                    </div>
                                    <div className="group-badge">
                                        {statusData?.summary?.indirectAttainment?.completed || 0}/{statusData?.summary?.indirectAttainment?.total || 0}
                                    </div>
                                </div>
                                <div className="group-list">
                                    {statusData?.indirectAttainment?.map((item) => (
                                        <div key={item._id} className={`simple-status-item ${item.status}`}>
                                            <span>{item.subject}</span>
                                            <StatusBadge status={item.status} />
                                        </div>
                                    ))}
                                    {statusData?.indirectAttainment?.length === 0 && <p className="no-data-small">No forms assigned yet.</p>}
                                </div>
                            </div>

                            {/* FACULTY FEEDBACK */}
                            <div className="status-group-card">
                                <div className="group-header">
                                    <div className="header-icon indigo">👨‍🏫</div>
                                    <div className="header-info">
                                        <h4>Academic Experience</h4>
                                        <span>Faculty Performance Reviews</span>
                                    </div>
                                    <div className="group-badge">
                                        {statusData?.summary?.facultyFeedback?.completed || 0}/{statusData?.summary?.facultyFeedback?.total || 0}
                                    </div>
                                </div>
                                <div className="group-list">
                                    {statusData?.facultyFeedback?.map((item) => (
                                        <div key={item._id} className={`simple-status-item ${item.status}`}>
                                            <span>{item.subject}</span>
                                            <StatusBadge status={item.status} />
                                        </div>
                                    ))}
                                    {statusData?.facultyFeedback?.length === 0 && <p className="no-data-small">No feedback assigned.</p>}
                                </div>
                            </div>

                            {/* QUIZZES */}
                            <div className="status-group-card">
                                <div className="group-header">
                                    <div className="header-icon amber">🧠</div>
                                    <div className="header-info">
                                        <h4>Assessments</h4>
                                        <span>Course Knowledge Quizzes</span>
                                    </div>
                                    <div className="group-badge">
                                        {statusData?.summary?.quizzes?.completed || 0}/{statusData?.summary?.quizzes?.total || 0}
                                    </div>
                                </div>
                                <div className="group-list">
                                    {statusData?.quizzes?.map((item) => (
                                        <div key={item._id} className={`simple-status-item ${item.status}`}>
                                            <div>
                                                <p className="item-main-text">{item.title}</p>
                                                {item.status === "completed" && <small className="score-text">Scored: {item.score}/{item.total}</small>}
                                            </div>
                                            <StatusBadge status={item.status} />
                                        </div>
                                    ))}
                                    {statusData?.quizzes?.length === 0 && <p className="no-data-small">No active quizzes.</p>}
                                </div>
                            </div>
                        </div>

                        <div className="action-row-modern">
                            <button className="download-btn-modern" onClick={handleDownload}>
                                📥 Export Submission Report
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default StudentFeedbackStatus;
