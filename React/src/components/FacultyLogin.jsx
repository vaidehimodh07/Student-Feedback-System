import React, { useState } from "react";
import api from "../utils/api";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./AuthPortal.css";

const FacultyLogin = () => {
  const navigate = useNavigate();
  const [facultyId, setFacultyId] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState("credentials");
  const [error, setError] = useState("");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleCredentialsSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/api/faculty/login", { facultyId, password });
      if (response.data.requireOtp) {
        setContact(response.data.contact);
        setStep("otp");
      } else {
        localStorage.setItem("faculty", JSON.stringify(response.data));
        navigate("/faculty/home");
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Invalid faculty credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpVerify = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/api/faculty/login-verify", { facultyId, otp });
      localStorage.setItem("faculty", JSON.stringify(response.data));
      navigate("/faculty/home");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Invalid OTP.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell auth-shell--faculty">
      <section className="auth-showcase">
        <div className="auth-badge">Faculty Board</div>
        <div className="auth-showcase-copy">
          <h1>Run feedback, quizzes, and student follow-ups from one control desk.</h1>
          <p>
            Publish activity quickly, watch completion rates, and nudge pending students
            before the semester slips past your team.
          </p>
          <div className="auth-feature-grid">
            <div className="auth-feature-card">
              <strong>Faster intervention</strong>
              <span>Track pending submissions and notify the right students without leaving the dashboard.</span>
            </div>
            <div className="auth-feature-card">
              <strong>OTP-protected access</strong>
              <span>Credentials first, then a clean verification step instead of a full page redirect.</span>
            </div>
          </div>
        </div>
        <div className="auth-preview-card">
          Demo faculty: <strong>FAC001</strong> / <strong>faculty123</strong> / OTP <strong>123456</strong>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-logo-row">
          <img src={rcti} alt="RCTI logo" />
          <div>
            <strong>Faculty Command Panel</strong>
            <span>Assessment and engagement workspace</span>
          </div>
        </div>

        <h2>Faculty Login</h2>
        <p>Sign in to manage activities, analytics, and student follow-ups.</p>

        <form className="auth-form" onSubmit={handleCredentialsSubmit}>
          {error ? <div className="auth-error">{error}</div> : null}

          <div className="auth-field">
            <label htmlFor="faculty-id">Faculty ID</label>
            <input
              id="faculty-id"
              value={facultyId}
              onChange={(event) => setFacultyId(event.target.value)}
              placeholder="Enter faculty ID"
              autoComplete="off"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="faculty-password">Password</label>
            <div className="auth-password-wrap">
              <input
                id="faculty-password"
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
            {loading ? "Sending OTP..." : "Continue to OTP"}
          </button>
        </form>

        <div className="auth-link-row">
          <span className="auth-helper-text">Looking for the student side?</span>
          <span className="auth-switch-link" onClick={() => navigate("/student-login")}>
            Switch to Student Board
          </span>
        </div>
      </section>

      {step === "otp" ? (
        <div className="otp-modal">
          <div className="otp-card">
            <h3>Verify OTP</h3>
            <p>
              Enter the OTP sent to <strong>{contact}</strong>. In local dev mode the OTP is
              <strong> 123456</strong>.
            </p>

            <form className="auth-form" onSubmit={handleOtpVerify}>
              {error ? <div className="auth-error">{error}</div> : null}

              <div className="auth-field">
                <label htmlFor="faculty-otp">One-Time Password</label>
                <input
                  id="faculty-otp"
                  className="otp-code-input"
                  value={otp}
                  onChange={(event) => setOtp(event.target.value)}
                  placeholder="123456"
                  autoComplete="one-time-code"
                  required
                />
              </div>

              <div className="otp-actions">
                <button className="auth-primary" type="submit" disabled={loading}>
                  {loading ? "Verifying..." : "Verify and Enter"}
                </button>
                <button
                  className="auth-secondary"
                  type="button"
                  onClick={() => {
                    setStep("credentials");
                    setOtp("");
                    setError("");
                  }}
                >
                  Back
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default FacultyLogin;
