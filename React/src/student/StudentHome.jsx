import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./StudentHome.css";
import "../components/CommonNavbar.css";

const StudentHome = () => {
  const navigate = useNavigate();
  // const [unreadCount, setUnreadCount] = useState(0);
  const student = JSON.parse(localStorage.getItem("student"));

  // 🔐 PROTECT ROUTE
  useEffect(() => {
    const student = localStorage.getItem("student");
    if (!student || student === "undefined") {
      navigate("/student-login");
    }
  }, [navigate]);

  // 🔔 FETCH UNREAD NOTIFICATIONS
  // useEffect(() => {
  //   if (student?._id) {
  //     const fetchUnread = async () => {
  //       try {
  //         const res = await axios.get(`http://localhost:5000/api/notifications/unread-count/student/${student._id}`);
  //         setUnreadCount(res.data.unreadCount);
  //       } catch (err) {
  //         console.error("Error fetching unread count", err);
  //       }
  //     };
  //     fetchUnread();
  //     const interval = setInterval(fetchUnread, 30000);
  //     return () => clearInterval(interval);
  //   }
  // }, [student?._id]);

  // 🚪 LOGOUT
  const handleLogout = () => {
    if (window.confirm("Are you really want to logout?")) {
      localStorage.removeItem("student");
      navigate("/student-login");
    }
  };

  return (
    <div className="faculty-internal-wrapper">
      <div className="common-navbar">
        <div className="nav-left">
          <img src={rcti} alt="College Logo" />
        </div>
        <div className="nav-center">
          <h3>Student Dashboard</h3>
        </div>
        <div className="nav-right">
          <button onClick={handleLogout} className="logout-btn">Logout</button>
        </div>
      </div>

      <div className="welcome-section">
        <h2>Welcome, {student.name}!</h2>
        <p>Manage your feedback and assessments below.</p>
      </div>

      <div className="faculty-dashboard-grid">
        <div className="dash-card" onClick={() => navigate("/student/give-feedback")}>
          <div className="card-icon">📝</div>
          <h4>Give Feedback</h4>
          <p>Share your academic experience and improve quality.</p>
        </div>

        <div className="dash-card" onClick={() => navigate("/student/feedback-status")}>
          <div className="card-icon">📊</div>
          <h4>Submission Status</h4>
          <p>Check your pending feedbacks and history.</p>
        </div>

        <div className="dash-card" onClick={() => navigate("/student/profile")}>
          <div className="card-icon">👤</div>
          <h4>My Profile</h4>
          <p>Manage your account settings and info.</p>
        </div>

        <div className="dash-card" onClick={() => navigate("/student/quiz")}>
          <div className="card-icon">🧠</div>
          <h4>Take Quiz</h4>
          <p>Participate in active skill assessments.</p>
        </div>
      </div>
    </div>
  );
};

export default StudentHome;
