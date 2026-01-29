import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import rcti from "../assets/rcti.png";
import "./FacultyHome.css";
import "../components/CommonNavbar.css";

const FacultyHome = () => {
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");

  useEffect(() => {
    if (!faculty?.facultyId) {
      navigate("/faculty-login");
    }
  }, [navigate]);

  useEffect(() => {
    if (faculty?._id) {
      const fetchUnread = async () => {
        try {
          const res = await axios.get(`http://localhost:5000/api/notifications/unread-count/faculty/${faculty._id}`);
          setUnreadCount(res.data.unreadCount);
        } catch (err) {
          console.error("Error fetching unread count", err);
        }
      };
      fetchUnread();
      const interval = setInterval(fetchUnread, 30000);
      return () => clearInterval(interval);
    }
  }, [faculty?._id, faculty?.facultyId]);

  const handleLogout = () => {
    if (window.confirm("Are you sure you want to logout?")) {
      localStorage.removeItem("faculty");
      navigate("/faculty-login");
    }
  };

  return (
    <div className="faculty-home-wrapper">
      <div className="common-navbar">
        <div className="nav-left">
          <img src={rcti} alt="College Logo" />
        </div>
        <div className="nav-center">
          <h3>Faculty Dashboard</h3>
        </div>
        <div className="nav-right">
          <button onClick={() => navigate("/faculty/notifications")} style={{ position: "relative", background: "none", border: "none", color: "white", cursor: "pointer", fontSize: "20px" }}>
            🔔 {unreadCount > 0 && <span style={{ position: "absolute", top: "-5px", right: "-5px", background: "red", color: "white", borderRadius: "50%", padding: "2px 6px", fontSize: "10px" }}>{unreadCount}</span>}
          </button>
          <button onClick={handleLogout} className="logout-btn">Logout</button>
        </div>
      </div>

      <div className="welcome-section">
        <h2>Welcome, {faculty.name}!</h2>
        <p>Manage your assessments, quizzes and attainment analytics below.</p>
      </div>

      <div className="faculty-dashboard-grid">
        <div className="dash-card" onClick={() => navigate("/faculty/create-feedback")}>
          <div className="card-icon">📝</div>
          <h4>Create Feedback</h4>
          <p>Design and publish indirect attainment forms.</p>
        </div>

        <div className="dash-card" onClick={() => navigate("/faculty/view-feedback")}>
          <div className="card-icon">👁️</div>
          <h4>View Feedback</h4>
          <p>Review submitted responses and student feedback.</p>
        </div>

        <div className="dash-card" onClick={() => navigate("/faculty/feedback-status")}>
          <div className="card-icon">📊</div>
          <h4>Feedback Status</h4>
          <p>Monitor completion status periodically.</p>
        </div>

        <div className="dash-card" onClick={() => navigate("/faculty/indirect-attainment-analytics")}>
          <div className="card-icon">📈</div>
          <h4>CO Attainment</h4>
          <p>Analyze course outcomes attainment data.</p>
        </div>

        <div className="dash-card" onClick={() => navigate("/faculty/create-quiz")}>
          <div className="card-icon">🧠</div>
          <h4>Create Quiz</h4>
          <p>Create and manage student assessments.</p>
        </div>

        <div className="dash-card" onClick={() => navigate("/faculty/quiz-analytics")}>
          <div className="card-icon">📉</div>
          <h4>Quiz Analytics</h4>
          <p>View performance reports for your quizzes.</p>
        </div>

        <div className="dash-card" onClick={() => navigate("/faculty/drafts")}>
          <div className="card-icon">📁</div>
          <h4>Drafts</h4>
          <p>Continue working on saved items.</p>
        </div>

        <div className="dash-card" onClick={() => navigate("/faculty/upload-students")}>
          <div className="card-icon">📤</div>
          <h4>Bulk Student Upload</h4>
          <p>Upload student data via Excel files.</p>
        </div>

        <div className="dash-card" onClick={() => navigate("/faculty/profile")}>
          <div className="card-icon">👤</div>
          <h4>My Profile</h4>
          <p>Update your personal and professional profile details.</p>
        </div>
      </div>
    </div>
  );
};

export default FacultyHome;
