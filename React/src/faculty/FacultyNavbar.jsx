import React from "react";
import { useNavigate } from "react-router-dom";

const FacultyNavbar = () => {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("faculty");
    navigate("/faculty-login");
  };

  return (
    <div style={styles.nav}>
      <h3>Faculty Dashboard</h3>
      <button onClick={handleLogout} style={styles.btn}>
        Logout
      </button>
    </div>
  );
};

export default FacultyNavbar;

const styles = {
  nav: {
    display: "flex",
    justifyContent: "space-between",
    padding: "12px 20px",
    background: "#0f766e",
    color: "#fff",
  },
  btn: {
    background: "#fff",
    color: "#0f766e",
    border: "none",
    padding: "6px 12px",
    cursor: "pointer",
    borderRadius: "4px",
  },
};
