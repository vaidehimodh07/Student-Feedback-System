/* eslint-disable no-unused-vars */
import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "./Register.css";

const FacultyLogin = () => {
  const navigate = useNavigate();
  const [facultyId, setFacultyId] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState(1); // 1: Credentials, 2: OTP
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // ⚡ TEMPORARY BYPASS: Auto-login as a dummy faculty for development
  React.useEffect(() => {
    const dummyFaculty = {
      facultyId: "FAC001",
      name: "Admin Faculty",
      email: "faculty@example.com",
      dept: "Computer Engineering"
    };
    localStorage.setItem("faculty", JSON.stringify(dummyFaculty));
    navigate("/faculty/home");
  }, [navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (step === 1) {
      // Step 1: Verify Credentials & Send OTP
      try {
        const res = await axios.post("http://localhost:5000/api/faculty/login", {
          facultyId,
          password
        });
        if (res.data.requireOtp) {
          setStep(2);
          alert("OTP sent to " + res.data.contact);
        } else {
          // Direct login (if OTP not required)
          localStorage.setItem("faculty", JSON.stringify(res.data));
          navigate("/faculty/home");
        }
      } catch (err) {
        console.error("Login Error:", err.response?.data || err.message);
        setError(err.response?.data?.message || "Invalid Faculty ID or Password");
      }
    } else {
      // Step 2: Verify OTP
      try {
        const res = await axios.post("http://localhost:5000/api/faculty/login-verify", {
          facultyId,
          otp
        });
        localStorage.setItem("faculty", JSON.stringify(res.data));
        navigate("/faculty/home");
      } catch (err) {
        console.error("OTP Error:", err.response?.data || err.message);
        setError(err.response?.data?.message || "Invalid OTP");
      }
    }
    setLoading(false);
  };

  // Eye Icon SVG Components
  const EyeOpen = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
      <circle cx="12" cy="12" r="3"></circle>
    </svg>
  );

  const EyeClosed = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
      <line x1="1" y1="1" x2="23" y2="23"></line>
    </svg>
  );

  return (
    <div className="register-container">
      <form className="register-form" onSubmit={handleLogin}>
        <h2>Faculty Login</h2>

        {error && (
          <p style={{
            color: "#dc2626",
            background: "#fee2e2",
            padding: "10px 15px",
            borderRadius: "8px",
            marginBottom: "15px",
            fontSize: "14px",
            textAlign: "center"
          }}>
            {error}
          </p>
        )}

        {step === 1 && (
          <>
            <div className="form-group">
              <label htmlFor="facultyId">Faculty ID:</label>
              <input
                type="text"
                id="facultyId"
                value={facultyId}
                onChange={(e) => setFacultyId(e.target.value)}
                placeholder="Enter your Faculty ID"
                required
                autoComplete="off"
              />
            </div>

            <div className="form-group" style={{ position: "relative" }}>
              <label htmlFor="password">Password:</label>
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
                style={{ paddingRight: "45px" }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: "absolute",
                  right: "12px",
                  top: "38px",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  padding: "4px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "4px",
                  transition: "background 0.2s"
                }}
                onMouseEnter={(e) => e.target.style.background = "#f3f4f6"}
                onMouseLeave={(e) => e.target.style.background = "transparent"}
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOpen /> : <EyeClosed />}
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <div className="form-group">
            <label htmlFor="otp">Enter OTP:</label>
            <input
              type="text"
              id="otp"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Enter OTP sent to your email"
              required
              autoComplete="one-time-code"
              style={{ letterSpacing: "4px", textAlign: "center", fontSize: "18px" }}
            />
            <p style={{ fontSize: "12px", color: "#666", marginTop: "8px", textAlign: "center" }}>
              OTP sent to your registered email
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            opacity: loading ? 0.7 : 1,
            cursor: loading ? "not-allowed" : "pointer"
          }}
        >
          {loading ? "Please wait..." : step === 1 ? "Send OTP" : "Verify & Login"}
        </button>

        {step === 2 && (
          <button
            type="button"
            onClick={() => { setStep(1); setOtp(""); setError(""); }}
            style={{
              marginTop: "10px",
              background: "#6b7280",
              color: "white",
              border: "none",
              padding: "10px 20px",
              borderRadius: "8px",
              cursor: "pointer",
              width: "100%"
            }}
          >
            Back to Login
          </button>
        )}

        <p
          className="register-link"
          onClick={() => navigate("/faculty-register")}
          style={{ marginTop: "20px", cursor: "pointer", color: "#0f766e" }}
        >
          New faculty? Register here
        </p>
      </form>
    </div>
  );
};

export default FacultyLogin;
