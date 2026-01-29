import React from "react";
import { useNavigate } from "react-router-dom";
import "./RoleSelect.css";
import studentLogo from "../assets/student.png";
import facultyLogo from "../assets/faculty.jfif";

const RoleSelect = () => {
  const navigate = useNavigate();

  return (
    <div className="role-container">
      <h2>Select Your Role</h2>

      <div className="role-cards">
        <div
          className="role-card"
          onClick={() => navigate("/student-login")}
        >
          <img src={studentLogo} alt="Student" />
          <h3>Student</h3>
        </div>

        <div
          className="role-card"
          onClick={() => navigate("/faculty-register")}
        >
          <img src={facultyLogo} alt="Faculty" />
          <h3>Faculty</h3>
        </div>
      </div>
    </div>
  );
};

export default RoleSelect;
