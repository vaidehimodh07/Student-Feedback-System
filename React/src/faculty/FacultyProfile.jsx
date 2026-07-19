import React, { useState } from "react";
import api from "../utils/api";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./FacultyProfile.css";
import "./FacultyWorkspace.css";

const FacultyProfile = () => {
  const navigate = useNavigate();
  const [faculty, setFaculty] = useState(JSON.parse(localStorage.getItem("faculty") || "{}"));
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: faculty.name || "",
    contact: faculty.contact || "",
    department: faculty.department || ""
  });

  React.useEffect(() => {
    if (!faculty || !faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
    }
  }, [faculty.facultyId, navigate]);

  const handleChange = (event) => {
    setFormData({ ...formData, [event.target.name]: event.target.value });
  };

  const handleSave = async () => {
    if (!faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
      return;
    }

    try {
      const response = await api.put(`/api/faculty/update/${faculty._id}`, formData);
      localStorage.setItem("faculty", JSON.stringify(response.data));
      setFaculty(response.data);
      setIsEditing(false);
      alert("Profile updated successfully!");
    } catch (error) {
      console.error("Error updating profile:", error);
      const errMsg = error.response?.data?.error || error.response?.data?.message || error.message || "Unknown error";
      alert(`Error updating profile: ${errMsg}`);
    }
  };

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>Faculty Profile</strong>
            <span>Identity, contact, and department details</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button onClick={() => navigate("/faculty/home")} className="faculty-secondary-btn">Back to Dashboard</button>
          <button onClick={() => setIsEditing((current) => !current)} className="faculty-action-btn">
            {isEditing ? "Stop Editing" : "Edit Profile"}
          </button>
        </div>
      </header>

      <div className="faculty-page-body">
        <section className="faculty-hero">
          <div className="faculty-hero__primary">
            <span className="faculty-hero__eyebrow">Faculty Identity</span>
            <h2>{faculty.name || "Faculty Member"}</h2>
            <p>
              Keep this profile current so dashboard ownership, reminders, and department-specific
              workflows stay tied to the correct faculty account.
            </p>
            <div className="faculty-hero__meta">
              <span className="faculty-chip faculty-chip--teal">{faculty.facultyId || "No faculty ID"}</span>
              <span className="faculty-chip">{faculty.department || "Department not set"}</span>
              <span className="faculty-chip">{faculty.email || "Email unavailable"}</span>
            </div>
          </div>

          <aside className="faculty-hero__aside">
            <div className="faculty-mini-stat">
              <span>Profile Mode</span>
              <strong>{isEditing ? "Editing" : "Review"}</strong>
              <p>Only faculty-controlled fields are editable here to keep the record predictable.</p>
            </div>
            <div className="faculty-mini-stat">
              <span>Primary Contact</span>
              <strong>{faculty.contact || "--"}</strong>
              <p>Used for account support and your faculty verification flow.</p>
            </div>
          </aside>
        </section>

        <section className="faculty-grid-2">
          <article className="faculty-card faculty-profile-summary">
            <div className="faculty-profile-avatar">
              {faculty.name?.charAt(0) || "F"}
            </div>
            <div>
              <h3>{faculty.name}</h3>
              <p>{faculty.email}</p>
            </div>
            <div className="faculty-banner-note">
              This page now matches the newer student-side treatment instead of the old single-column form card.
            </div>
          </article>

          <article className="faculty-surface">
            <div className="faculty-section-head">
              <div>
                <h3>Profile Details</h3>
                <p>Edit only the fields you should actively control.</p>
              </div>
            </div>

            <div className="faculty-field-grid">
              <div className="faculty-field">
                <label>Full Name</label>
                {isEditing ? <input name="name" value={formData.name} onChange={handleChange} /> : <div className="faculty-static-field">{faculty.name}</div>}
              </div>
              <div className="faculty-field">
                <label>Email Address</label>
                <div className="faculty-static-field">{faculty.email}</div>
              </div>
              <div className="faculty-field">
                <label>Contact Number</label>
                {isEditing ? <input name="contact" value={formData.contact} onChange={handleChange} /> : <div className="faculty-static-field">{faculty.contact}</div>}
              </div>
              <div className="faculty-field">
                <label>Department</label>
                {isEditing ? <input name="department" value={formData.department} onChange={handleChange} /> : <div className="faculty-static-field">{faculty.department}</div>}
              </div>
              <div className="faculty-field">
                <label>Faculty ID</label>
                <div className="faculty-static-field">{faculty.facultyId}</div>
              </div>
            </div>

            <div className="faculty-profile-actions">
              {isEditing ? (
                <button onClick={handleSave} className="faculty-action-btn">Save Changes</button>
              ) : null}
              <button onClick={() => navigate("/faculty/home")} className="faculty-secondary-btn">Go to Dashboard</button>
            </div>
          </article>
        </section>
      </div>
    </div>
  );
};

export default FacultyProfile;
