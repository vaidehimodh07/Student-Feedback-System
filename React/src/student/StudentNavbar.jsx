import React from "react";
import { useNavigate } from "react-router-dom";

const StudentNavbar = () => {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("student");
    navigate("/student-login");
  };

  return (
    <div style={styles.nav}>
      <h3>Student Dashboard</h3>
      <button onClick={handleLogout} style={styles.btn}>
        Logout
      </button>
    </div>
  );
};

export default StudentNavbar;

const styles = {
  nav: {
    display: "flex",
    justifyContent: "space-between",
    padding: "12px 20px",
    background: "#4f46e5",
    color: "#fff",
  },
  btn: {
    background: "#fff",
    color: "#4f46e5",
    border: "none",
    padding: "6px 12px",
    cursor: "pointer",
    borderRadius: "4px",
  },
};
