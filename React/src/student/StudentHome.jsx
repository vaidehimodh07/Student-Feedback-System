import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import rcti from "../assets/rcti.png";
import { SkeletonCard, SkeletonText } from "../components/Skeleton";
import { withMinimumDelay } from "../utils/withMinimumDelay";
import "./StudentHome.css";

const StudentHome = () => {
  const navigate = useNavigate();
  const student = JSON.parse(localStorage.getItem("student") || "null");
  const [summary, setSummary] = useState({ facultyFeedback: { completed: 0, total: 0 }, indirectAttainment: { completed: 0, total: 0 }, quizzes: { completed: 0, total: 0 } });
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const fetchAttempted = useRef(false);

  useEffect(() => {
    if (!student) {
      navigate("/student-login");
      return;
    }

    if (fetchAttempted.current) return;
    fetchAttempted.current = true;

    const fetchSummary = async () => {
      try {
        setLoading(true);
        const semester = student.semester?.match(/\d/)?.[0] || student.semester;
        const className = student.className || student.semester;
        const params = new URLSearchParams({ studentId: student._id, semester });
        if (className) params.set("className", className);
        if (student.division) params.set("division", student.division);

        const response = await withMinimumDelay(
          api.get(`/api/feedback/student-status?${params.toString()}`)
        );
        
        if (response?.data?.summary) {
          setSummary(response.data.summary);
        }
      } catch (error) {
        console.error("[StudentHome] Error:", error?.message || error);
      } finally {
        setLoading(false);
      }
    };

    const fetchUnreadCount = async () => {
      try {
        const response = await api.get(`/api/notifications/unread-count/student/${student._id}`);
        setUnreadCount(response?.data?.unreadCount ?? 0);
      } catch (error) {
        console.error("[StudentHome] Unread count error:", error?.message || error);
      }
    };

    fetchSummary();
    fetchUnreadCount();
  }, [navigate, student]);

  if (!student) return null;

  const quickStats = [
    {
      label: "Feedback Done",
      value: `${summary?.facultyFeedback?.completed || 0}/${summary?.facultyFeedback?.total || 0}`,
      tone: "teal"
    },
    {
      label: "CO Forms Done",
      value: `${summary?.indirectAttainment?.completed || 0}/${summary?.indirectAttainment?.total || 0}`,
      tone: "orange"
    },
    {
      label: "Quizzes Done",
      value: `${summary?.quizzes?.completed || 0}/${summary?.quizzes?.total || 0}`,
      tone: "slate"
    }
  ];

  const cards = [
    {
      icon: "📝",
      title: "Give Feedback",
      body: "Open active feedback forms, submit them once, then revisit them as read-only previews.",
      action: () => navigate("/student/give-feedback")
    },
    {
      icon: "📊",
      title: "Submission Status",
      body: "Track pending and completed feedback plus quiz progress in one place.",
      action: () => navigate("/student/feedback-status")
    },
    {
      icon: "🧠",
      title: "Take Quiz",
      body: "Answer active quizzes and reopen completed ones to review your submitted options.",
      action: () => navigate("/student/quiz")
    },
    {
      icon: "👤",
      title: "Profile",
      body: "Update your personal details and keep your account information clean.",
      action: () => navigate("/student/profile")
    }
  ];

  return (
    <div className="student-home-shell">
      <header className="student-home-topbar">
        <div className="student-home-brand">
          <img src={rcti} alt="RCTI logo" />
          <div>
            <strong>Student Workspace</strong>
            <span>{student.className || `Sem ${student.semester}`} • {student.division || "Batch"}</span>
          </div>
        </div>
        <div className="student-home-actions">
          <button className="student-home-ghost" onClick={() => navigate("/student/notifications")}>
            Notifications
            {unreadCount > 0 ? <span className="student-home-notif-badge">{unreadCount}</span> : null}
          </button>
          <button
            className="student-home-logout"
            onClick={() => {
              localStorage.removeItem("student");
              navigate("/student-login");
            }}
          >
            Logout
          </button>
        </div>
      </header>

      <section className="student-home-hero">
        <div>
          <p className="student-home-kicker">Welcome back</p>
          <h1>{student.name}</h1>
          <p className="student-home-copy">
            Keep up with feedback cycles, revisit what you already submitted, and stay ahead on quizzes.
          </p>
        </div>
        <div className="student-home-stat-grid">
          {loading ? (
            <>
              <div className="student-home-stat student-home-stat--teal"><SkeletonText className="student-home-skeleton-label" /><SkeletonText className="student-home-skeleton-value" /></div>
              <div className="student-home-stat student-home-stat--orange"><SkeletonText className="student-home-skeleton-label" /><SkeletonText className="student-home-skeleton-value" /></div>
              <div className="student-home-stat student-home-stat--slate"><SkeletonText className="student-home-skeleton-label" /><SkeletonText className="student-home-skeleton-value" /></div>
            </>
          ) : quickStats.map((item) => (
            <div key={item.label} className={`student-home-stat student-home-stat--${item.tone}`}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="student-home-card-grid">
        {loading ? cards.map((card) => (
          <SkeletonCard key={card.title} className="student-home-skeleton-card" lines={2} />
        )) : cards.map((card) => (
          <button key={card.title} className="student-home-card" onClick={card.action}>
            <div className="student-home-card-icon">{card.icon}</div>
            <h3>{card.title}</h3>
            <p>{card.body}</p>
          </button>
        ))}
      </section>
    </div>
  );
};

export default StudentHome;
