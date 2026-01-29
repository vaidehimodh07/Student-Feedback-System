import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "./Register.css";

const StudentRegister = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    enrollment: "",
    name: "",
    email: "",
    contact: "",
    semester: "",
    division: "",
    password: "",
    confirmPassword: ""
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
      await axios.post("http://localhost:5000/api/students/register", {
        enrollment: formData.enrollment,
        name: formData.name,
        email: formData.email,
        contact: formData.contact,
        semester: formData.semester,
        division: formData.division,
        password: formData.password
      });

      alert("Student registered successfully");
      navigate("/student-login");
    } catch (error) {
      console.error(error);
      alert("Registration failed: " + (error.response?.data?.error || "Unknown error"));
    }
  };

  return (
    <div className="register-container">
      <h2>Student Registration</h2>

      <form className="register-form" onSubmit={handleRegister}>
        <input name="enrollment" placeholder="Enrollment Number" value={formData.enrollment} onChange={handleChange} required autoComplete="off" />
        <input name="name" placeholder="Full Name" value={formData.name} onChange={handleChange} required autoComplete="off" />
        <input name="email" type="email" placeholder="Email" value={formData.email} onChange={handleChange} required autoComplete="off" />
        <input name="contact" placeholder="Contact Number" value={formData.contact} onChange={handleChange} required autoComplete="off" />

        <div style={{ display: "flex", gap: "10px" }}>
          <input name="semester" placeholder="Sem" value={formData.semester} onChange={handleChange} required style={{ flex: 1 }} autoComplete="off" />
          <input name="division" placeholder="Div" value={formData.division} onChange={handleChange} required style={{ flex: 1 }} autoComplete="off" />
        </div>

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

        <p
          style={{ marginTop: "12px", fontSize: "13px", textAlign: "center", cursor: "pointer", color: "#4f46e5" }}
          onClick={() => navigate("/student-login")}
        >
          Already registered? Login
        </p>
      </form>
    </div>
  );
};
export default StudentRegister;
