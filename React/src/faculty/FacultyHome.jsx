import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import rcti from "../assets/rcti.png";
import "./FacultyHome.css";
import "./FacultyWorkspace.css";

const FacultyHome = () => {
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
  const fetchAttempted = useRef(false);

  useEffect(() => {
    if (!faculty?.facultyId) {
      navigate("/faculty-login");
    }
  }, [navigate]);

  useEffect(() => {
    if (fetchAttempted.current || !faculty?._id) return;
    fetchAttempted.current = true;

    const fetchUnread = async () => {
      try {
        const res = await api.get(`/api/notifications/unread-count/faculty/${faculty._id}`);
        setUnreadCount(res.data.unreadCount);
      } catch (err) {
        console.error("Error fetching unread count", err);
      }
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, [faculty?._id]);

  const handleLogout = () => {
    if (window.confirm("Are you sure you want to logout?")) {
      localStorage.removeItem("faculty");
      navigate("/faculty-login");
    }
  };

  const spotlightCards = [
    {
      title: "Create Feedback",
      body: "Publish faculty or indirect-attainment forms with cleaner control over semesters, divisions, and drafts.",
      action: "Open Builder",
      route: "/faculty/create-feedback"
    },
    {
      title: "Student Tracker",
      body: "See who still has pending feedback or quizzes and send reminder notifications directly from one table.",
      action: "View Tracker",
      route: "/faculty/feedback-status"
    },
    {
      title: "Create Quiz",
      body: "Draft or publish new quiz assessments and manage question banks for your class.",
      action: "Open Builder",
      route: "/faculty/create-quiz"
    }
  ];

  const actionCards = [
    { icon: "📝", title: "Feedback Reports", body: "Inspect published faculty feedback and satisfaction breakdowns.", route: "/faculty/view-feedback" },
    { icon: "🎯", title: "CO Attainment", body: "Review outcome strength and attainment trends from submitted ratings.", route: "/faculty/indirect-attainment-analytics" },
    { icon: "📈", title: "Quiz Analytics", body: "Compare scores, class average, and participation by quiz.", route: "/faculty/quiz-analytics" },
    { icon: "📁", title: "Draft Workspace", body: "Resume unfinished feedback forms and quiz drafts.", route: "/faculty/drafts" },
    { icon: "📤", title: "Student Upload", body: "Bulk import or sync class records from Excel.", route: "/faculty/upload-students" },
    { icon: "🎓", title: "Student Management", body: "View, filter, and manually update student semesters after upload.", route: "/faculty/manage-students" },
    { icon: "🗓️", title: "Academic Years", body: "Create new academic years and auto-promote students to their correct semester.", route: "/faculty/academic-years" },
    { icon: "👤", title: "Faculty Profile", body: "Update your contact and department details.", route: "/faculty/profile" }
  ];

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="College Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>Faculty Command Center</strong>
            <span>Assessment, reminders, and attainment workspace</span>
          </div>
        </div>

        <div className="faculty-topbar__actions">
          <button className="faculty-icon-btn" onClick={() => navigate("/faculty/notifications")}>
            🔔
            {unreadCount > 0 ? <span className="faculty-icon-btn__count">{unreadCount}</span> : null}
          </button>
          <button className="faculty-secondary-btn" onClick={() => navigate("/faculty/profile")}>
            Profile
          </button>
          <button onClick={handleLogout} className="faculty-action-btn">Logout</button>
        </div>
      </header>

      <div className="faculty-page-body">
        <section className="faculty-hero">
          <div className="faculty-hero__primary">
            <span className="faculty-hero__eyebrow">Faculty Dashboard</span>
            <h1>Welcome back, {faculty.name || "Faculty"}.</h1>
            <p>
              Run academic activity from one place: publish feedback, launch quizzes,
              watch pending submissions, and review attainment signals without hopping
              through disconnected screens.
            </p>
            <div className="faculty-hero__meta">
              <span className="faculty-chip faculty-chip--teal">{faculty.department || "Department not set"}</span>
              <span className="faculty-chip">{faculty.facultyId || "Faculty ID unavailable"}</span>
              <span className="faculty-chip">{unreadCount} unread notification{unreadCount === 1 ? "" : "s"}</span>
            </div>
          </div>

          <aside className="faculty-hero__aside">
            <div className="faculty-mini-stat">
              <span>Priority Queue</span>
              <strong>{unreadCount}</strong>
              <p>Unread faculty notifications waiting for attention.</p>
            </div>
            <div className="faculty-mini-stat">
              <span>Fastest Route</span>
              <strong>Tracker</strong>
              <p>Use the engagement table first if you need visible follow-up progress today.</p>
            </div>
          </aside>
        </section>

        <section className="faculty-grid-3 faculty-home-spotlights">
          {spotlightCards.map((card) => (
            <article key={card.title} className="faculty-card faculty-home-spotlight">
              <h3>{card.title}</h3>
              <p>{card.body}</p>
              <button className="faculty-ghost-btn" onClick={() => navigate(card.route)}>
                {card.action}
              </button>
            </article>
          ))}
        </section>

        <section className="faculty-section-head faculty-home-section-head">
          <div>
            <h3>Operational Areas</h3>
            <p>Everything else you need for reporting, imports, drafts, and faculty account management.</p>
          </div>
        </section>

        <section className="faculty-dashboard-grid">
          {actionCards.map((card) => (
            <article key={card.title} className="dash-card" onClick={() => navigate(card.route)}>
              <div className="card-icon">{card.icon}</div>
              <h4>{card.title}</h4>
              <p>{card.body}</p>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
};

export default FacultyHome;
