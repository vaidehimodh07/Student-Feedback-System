import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./FacultyProfile.css";
import "../components/CommonNavbar.css";

const FacultyProfile = () => {
  const navigate = useNavigate();
  const [faculty, setFaculty] = useState(JSON.parse(localStorage.getItem("faculty") || "{}"));
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: faculty.name || "",
    contact: faculty.contact || "",
    department: faculty.department || ""
  });

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSave = async () => {
    try {
      const res = await axios.put(`http://localhost:5000/api/faculty/update/${faculty._id}`, formData);
      localStorage.setItem("faculty", JSON.stringify(res.data));
      setFaculty(res.data);
      setIsEditing(false);
      alert("Profile updated successfully!");
    } catch (e) { alert("Error updating profile"); }
  };

  return (
    <div className="faculty-internal-wrapper">
      <div className="common-navbar">
        <div className="nav-left">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} style={{ cursor: 'pointer' }} />
        </div>
        <div className="nav-center">
          <h3>My Profile</h3>
        </div>
        <div className="nav-right">
          <button onClick={() => navigate("/faculty/home")} className="logout-btn">Back</button>
        </div>
      </div>

      <div className="profile-page-container">
        <div className="profile-content-card">
          <div className="profile-photo-placeholder">
            {faculty.name?.charAt(0) || "F"}
          </div>
          <div className="profile-header-info">
            <h2>{faculty.name}</h2>
            <p className="faculty-id-text">ID: {faculty.facultyId}</p>
          </div>

          <div className="profile-details-grid">
            <div className="detail-row">
              <label>Full Name</label>
              {isEditing ? <input name="name" value={formData.name} onChange={handleChange} /> : <p>{faculty.name}</p>}
            </div>
            <div className="detail-row">
              <label>Email Address</label>
              <p>{faculty.email}</p>
            </div>
            <div className="detail-row">
              <label>Contact Number</label>
              {isEditing ? <input name="contact" value={formData.contact} onChange={handleChange} /> : <p>{faculty.contact}</p>}
            </div>
            <div className="detail-row">
              <label>Department</label>
              {isEditing ? <input name="department" value={formData.department} onChange={handleChange} /> : <p>{faculty.department}</p>}
            </div>
          </div>

          <div className="profile-footer-actions">
            {isEditing ? (
              <button onClick={handleSave} className="save-profile-btn">Save Changes</button>
            ) : (
              <button onClick={() => setIsEditing(true)} className="edit-profile-btn">Edit Profile</button>
            )}
            <button onClick={() => navigate("/faculty/home")} className="cancel-profile-btn">Go to Dashboard</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FacultyProfile;
