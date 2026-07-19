import React, { useState } from "react";
import api from "../utils/api";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./StudentProfile.css";

const StudentProfile = () => {
  const navigate = useNavigate();
  const [student, setStudent] = useState(JSON.parse(localStorage.getItem("student") || "null"));
  const [isEditing, setIsEditing] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [formData, setFormData] = useState({
    contact: student?.contact || "",
    address: student?.address || ""
  });
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });

  if (!student) {
    navigate("/student-login");
    return null;
  }

  const handleSave = async () => {
    try {
      const response = await api.put(`/api/students/update/${student._id}`, formData);
      localStorage.setItem("student", JSON.stringify(response.data));
      setStudent(response.data);
      setIsEditing(false);
      alert("Profile updated successfully.");
    } catch (error) {
      alert("Failed to update profile.");
    }
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      alert("New passwords do not match.");
      return;
    }

    try {
      await api.put(`/api/students/change-password/${student._id}`, {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });
      setShowPasswordModal(false);
      setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
      alert("Password changed successfully.");
    } catch (error) {
      alert(error.response?.data?.error || "Failed to change password.");
    }
  };

  return (
    <div className="student-profile-shell">
      <header className="student-profile-topbar">
        <div className="student-profile-brand">
          <img src={rcti} alt="RCTI logo" />
          <div>
            <strong>Student Profile</strong>
            <span>{student.enrollment}</span>
          </div>
        </div>
        <button className="student-profile-back" onClick={() => navigate("/student/home")}>
          Dashboard
        </button>
      </header>

      <section className="student-profile-grid">
        <div className="student-profile-card student-profile-card--hero">
          <div className="student-profile-avatar">{student.name?.slice(0, 1) || "S"}</div>
          <h1>{student.name}</h1>
          <p>{student.email}</p>
          <div className="student-profile-tags">
            <span>{student.className || `Sem ${student.semester}`}</span>
            <span>Division {student.division || "-"}</span>
          </div>
        </div>

        <div className="student-profile-card">
          <div className="student-profile-card-head">
            <div>
              <p className="student-profile-kicker">Editable details</p>
              <h2>Contact Information</h2>
            </div>
            <button
              className="student-profile-secondary"
              onClick={() => setIsEditing((current) => !current)}
            >
              {isEditing ? "Stop Editing" : "Edit Profile"}
            </button>
          </div>

          <div className="student-profile-fields">
            <label>
              <span>Mobile Number</span>
              <input
                value={formData.contact}
                disabled={!isEditing}
                onChange={(event) => setFormData((current) => ({ ...current, contact: event.target.value }))}
              />
            </label>

            <label>
              <span>Address</span>
              <textarea
                rows={4}
                value={formData.address}
                disabled={!isEditing}
                onChange={(event) => setFormData((current) => ({ ...current, address: event.target.value }))}
              />
            </label>

          </div>

          {isEditing ? (
            <div className="student-profile-actions">
              <button className="student-profile-primary" onClick={handleSave}>
                Save Changes
              </button>
            </div>
          ) : null}
        </div>

        <div className="student-profile-card">
          <div className="student-profile-card-head">
            <div>
              <p className="student-profile-kicker">Read only</p>
              <h2>Academic Snapshot</h2>
            </div>
          </div>

          <div className="student-profile-readonly">
            <div>
              <span>Enrollment</span>
              <strong>{student.enrollment}</strong>
            </div>
            <div>
              <span>Semester</span>
              <strong>{student.semester}</strong>
            </div>
            <div>
              <span>Class</span>
              <strong>{student.className || "-"}</strong>
            </div>
            <div>
              <span>Division</span>
              <strong>{student.division || "-"}</strong>
            </div>
            <div>
              <span>Email</span>
              <strong>{student.email}</strong>
            </div>
          </div>
        </div>

        <div className="student-profile-card">
          <div className="student-profile-card-head">
            <div>
              <p className="student-profile-kicker">Security</p>
              <h2>Account Access</h2>
            </div>
          </div>

          <p className="student-profile-security-copy">
            Rotate your password whenever you share your device or if your credentials were exposed.
          </p>
          <button className="student-profile-primary" onClick={() => setShowPasswordModal(true)}>
            Change Password
          </button>
        </div>
      </section>

      {showPasswordModal ? (
        <div className="student-profile-modal">
          <div className="student-profile-modal-card">
            <h3>Update Password</h3>
            <p>Use your current password once, then set a new one.</p>
            <form className="student-profile-password-form" onSubmit={handleChangePassword}>
              <input
                type="password"
                placeholder="Current password"
                value={passwordData.currentPassword}
                onChange={(event) => setPasswordData((current) => ({ ...current, currentPassword: event.target.value }))}
                required
              />
              <input
                type="password"
                placeholder="New password"
                value={passwordData.newPassword}
                onChange={(event) => setPasswordData((current) => ({ ...current, newPassword: event.target.value }))}
                required
              />
              <input
                type="password"
                placeholder="Confirm new password"
                value={passwordData.confirmPassword}
                onChange={(event) => setPasswordData((current) => ({ ...current, confirmPassword: event.target.value }))}
                required
              />

              <div className="student-profile-actions">
                <button className="student-profile-primary" type="submit">
                  Update Password
                </button>
                <button
                  className="student-profile-secondary"
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default StudentProfile;
