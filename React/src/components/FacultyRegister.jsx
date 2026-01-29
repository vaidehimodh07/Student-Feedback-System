import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "./Register.css";

const FacultyRegister = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    facultyId: "",
    name: "",
    email: "",
    contact: "",
    department: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleRegister = async (e) => {
    e.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      alert("Passwords do not match");
      return;
    }

    try {
      await axios.post("http://localhost:5000/api/faculty/register", {
        facultyId: formData.facultyId,
        name: formData.name,
        email: formData.email,
        contact: formData.contact,
        department: formData.department,
        password: formData.password,
      });

      alert("Faculty registered successfully");
      navigate("/faculty-login");
    } catch (error) {
      console.error(error);
      alert("Faculty registration failed");
    }
  };

  return (
    <div className="register-container">
      <h2>Faculty Registration</h2>

      <form className="register-form" onSubmit={handleRegister}>
        <input
          name="facultyId"
          placeholder="Faculty ID"
          value={formData.facultyId}
          onChange={handleChange}
          required
          autoComplete="off"
        />

        <input
          name="name"
          placeholder="Full Name"
          value={formData.name}
          onChange={handleChange}
          required
          autoComplete="off"
        />

        <input
          name="email"
          type="email"
          placeholder="Email"
          value={formData.email}
          onChange={handleChange}
          required
          autoComplete="off"
        />

        <input
          name="contact"
          placeholder="Contact Number"
          value={formData.contact}
          onChange={handleChange}
          required
          autoComplete="off"
        />

        <input
          name="department"
          placeholder="Department"
          value={formData.department}
          onChange={handleChange}
          required
          autoComplete="off"
        />

        <div style={{ position: "relative" }}>
          <input
            name="password"
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            value={formData.password}
            onChange={handleChange}
            required
            autoComplete="new-password"
            style={{ width: "100%" }}
          />
          <span
            onClick={() => setShowPassword(!showPassword)}
            style={{ position: "absolute", right: "10px", top: "12px", cursor: "pointer", fontSize: "18px" }}
          >
            {showPassword ? "👁️" : "👁️‍🗨️"}
          </span>
        </div>

        <input
          name="confirmPassword"
          type={showPassword ? "text" : "password"}
          placeholder="Confirm Password"
          value={formData.confirmPassword}
          onChange={handleChange}
          required
          autoComplete="new-password"
        />

        <button type="submit">Register</button>

        {/* ✅ ALREADY REGISTERED LOGIN LINK */}
        <p
          style={{
            marginTop: "12px",
            fontSize: "13px",
            textAlign: "center",
            cursor: "pointer",
            color: "#0f766e",
          }}
          onClick={() => navigate("/faculty-login")}
        >
          Already registered? Login
        </p>
      </form>
    </div>
  );
};

export default FacultyRegister;
