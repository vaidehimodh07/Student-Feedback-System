import React, { useEffect, useState } from "react";
import api from "../utils/api";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./AuthPortal.css";

const StudentLogin = () => {
  const navigate = useNavigate();
  const [enrollment, setEnrollment] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("student")) {
      navigate("/student/home");
    }
  }, [navigate]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/api/students/login", { enrollment, password });
      localStorage.setItem("student", JSON.stringify(response.data));
      navigate("/student/home");
    } catch (_) {
      setError("Invalid enrollment number or password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <section className="auth-showcase">
        <div className="auth-badge">Student Board</div>
        <div className="auth-showcase-copy">
          <h1>Track feedback, quizzes, and progress from one clean workspace.</h1>
          <p>
            Review pending academic actions, revisit completed submissions, and stay aligned
            with your class activity without jumping across screens.
          </p>
          <div className="auth-feature-grid">
            <div className="auth-feature-card">
              <strong>Submission-aware access</strong>
              <span>Completed feedback and quizzes stay visible as read-only previews.</span>
            </div>
            <div className="auth-feature-card">
              <strong>Clear status tracking</strong>
              <span>See what is pending, completed, and scored before you even enter the dashboard.</span>
            </div>
          </div>
        </div>
        <div className="auth-preview-card">
          Demo student: <strong>STU001</strong> with password <strong>student123</strong>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-logo-row">
          <img src={rcti} alt="RCTI logo" />
          <div>
            <strong>Student Feedback System</strong>
            <span>Academic activity portal</span>
          </div>
        </div>

        <h2>Student Login</h2>
        <p>Sign in to open your student dashboard.</p>

        <form className="auth-form" onSubmit={handleLogin}>
          {error ? <div className="auth-error">{error}</div> : null}

          <div className="auth-field">
            <label htmlFor="enrollment">Enrollment Number</label>
            <input
              id="enrollment"
              value={enrollment}
              onChange={(event) => setEnrollment(event.target.value)}
              placeholder="Enter enrollment number"
              autoComplete="off"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="student-password">Password</label>
            <div className="auth-password-wrap">
              <input
                id="student-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword ? "🙈" : "👁"}
              </button>
            </div>
          </div>

          <button className="auth-primary" type="submit" disabled={loading}>
            {loading ? "Signing In..." : "Open Student Dashboard"}
          </button>
        </form>

        <div className="auth-link-row">
          <span className="auth-helper-text">Need the faculty portal instead?</span>
          <span className="auth-switch-link" onClick={() => navigate("/faculty-login")}>
            Switch to Faculty Board
          </span>
        </div>
      </section>
    </div>
  );
};

export default StudentLogin;
