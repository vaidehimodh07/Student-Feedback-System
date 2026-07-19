import React from "react";
import { useNavigate } from "react-router-dom";
import "./RoleSelect.css";
import studentLogo from "../assets/student.png";
import facultyLogo from "../assets/faculty.jfif";

const RoleSelect = () => {
  const navigate = useNavigate();

  return (
    <main className="role-shell">
      <section className="role-hero">
        <div className="role-badge">RCTI Academic Portal</div>
        <h1>One workspace for student submissions, faculty follow-ups, and semester visibility.</h1>
        <p>
          Start from the right board, review pending work faster, and keep feedback and
          quizzes moving without the old fragmented flow.
        </p>

        <div className="role-metrics">
          <div className="role-metric-card">
            <strong>Student Board</strong>
            <span>Feedback previews, quiz submissions, profile, and status tracking.</span>
          </div>
          <div className="role-metric-card">
            <strong>Faculty Board</strong>
            <span>Publishing, draft management, engagement tracking, and reminders.</span>
          </div>
        </div>
      </section>

      <section className="role-selection-panel">
        <div className="role-panel-heading">
          <span className="role-panel-kicker">Choose your board</span>
          <h2>Enter the portal</h2>
          <p>Select the workspace that matches your academic role.</p>
        </div>

        <div className="role-cards">
          <button
            type="button"
            className="role-card"
            onClick={() => navigate("/student-login")}
          >
            <div className="role-card-media role-card-media--student">
              <img src={studentLogo} alt="Student board" />
            </div>
            <div className="role-card-copy">
              <h3>Student Board</h3>
              <p>Open assigned feedback and quizzes, track submissions, and revisit completed work.</p>
            </div>
            <span className="role-card-action">Continue as Student</span>
          </button>

          <button
            type="button"
            className="role-card role-card--faculty"
            onClick={() => navigate("/faculty-login")}
          >
            <div className="role-card-media role-card-media--faculty">
              <img src={facultyLogo} alt="Faculty board" />
            </div>
            <div className="role-card-copy">
              <h3>Faculty Board</h3>
              <p>Manage classes, publish activities, review analytics, and follow up with pending students.</p>
            </div>
            <span className="role-card-action">Continue as Faculty</span>
          </button>
        </div>
      </section>
    </main>
  );
};

export default RoleSelect;
