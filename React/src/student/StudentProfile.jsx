import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./StudentProfile.css";

const StudentProfile = () => {
  const navigate = useNavigate();
  const [student, setStudent] = useState(JSON.parse(localStorage.getItem("student")));
  const [isEditing, setIsEditing] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [formData, setFormData] = useState({
    contact: student?.contact || "",
    address: student?.address || "",
    division: student?.division || ""
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });

  if (!student) {
    return <h3 style={{ textAlign: "center" }}>No student data found</h3>;
  }

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async () => {
    try {
      const res = await axios.put(`http://localhost:5000/api/students/update/${student._id}`, formData);
      localStorage.setItem("student", JSON.stringify(res.data));
      setStudent(res.data);
      setIsEditing(false);
      alert("Profile updated!");
    } catch (err) {
      console.error(err);
      alert("Update failed");
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      alert("New passwords do not match");
      return;
    }
    try {
      await axios.put(`http://localhost:5000/api/students/change-password/${student._id}`, {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });
      alert("Password changed successfully!");
      setShowPasswordModal(false);
      setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      alert("Password change failed: " + (err.response?.data?.error || err.message));
    }
  };

  return (
    <>
      <div className="student-navbar">
        <div className="nav-left"><img src={rcti} alt="RCTI Logo" /></div>
        <div className="nav-center"><h3>Student Profile</h3></div>
        <div className="nav-right">
          <span className="nav-icon" onClick={() => navigate("/student/home")} style={{ cursor: "pointer" }}>👤 Home</span>
        </div>
      </div>

      <div className="profile-container">
        <div className="profile-card">
          <div className="profile-header">
            <div className="profile-avatar">👩‍🎓</div>
            <h2>{student.name}</h2>
            <p>{student.enrollment}</p>
          </div>

          <div className="profile-details">
            <div className="detail-row">
              <span>Email</span>
              <span>{student.email}</span>
            </div>

            <div className="detail-row">
              <span>Contact (Mobile)</span>
              {isEditing ? (
                <input name="contact" value={formData.contact} onChange={handleChange} />
              ) : (
                <span>{student.contact}</span>
              )}
            </div>

            <div className="detail-row">
              <span>Address</span>
              {isEditing ? (
                <input name="address" value={formData.address} onChange={handleChange} />
              ) : (
                <span>{student.address || "Not provided"}</span>
              )}
            </div>

            <div className="detail-row">
              <span>Semester</span>
              <span>{student.semester}</span>
            </div>

            <div className="detail-row">
              <span>Division</span>
              {isEditing ? (
                <select name="division" value={formData.division} onChange={handleChange} style={{ padding: "5px", borderRadius: "4px" }}>
                  <option value="A">Division A</option>
                  <option value="B">Division B</option>
                  <option value="C">Division C</option>
                </select>
              ) : (
                <span>{student.division}</span>
              )}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "20px" }}>
            {isEditing ? (
              <div style={{ display: "flex", gap: "10px" }}>
                <button className="back-btn" onClick={handleSave} style={{ flex: 1, background: "#10b981" }}>Save Changes</button>
                <button className="back-btn" onClick={() => setIsEditing(false)} style={{ flex: 1, background: "#6b7280" }}>Cancel</button>
              </div>
            ) : (
              <div style={{ display: "flex", gap: "10px" }}>
                <button className="back-btn" onClick={() => setIsEditing(true)} style={{ flex: 1, background: "#4f46e5" }}>Edit Profile</button>
                <button className="back-btn" onClick={() => setShowPasswordModal(true)} style={{ flex: 1, background: "#f59e0b" }}>Change Password</button>
              </div>
            )}
            {!isEditing && (
              <button className="back-btn" onClick={() => navigate("/student/home")} style={{ width: "100%" }}>Back</button>
            )}
          </div>
        </div>

        {/* Password Modal */}
        {showPasswordModal && (
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 }}>
            <div style={{ background: "white", padding: "30px", borderRadius: "12px", width: "400px" }}>
              <h3>Change Password</h3>
              <form onSubmit={handleChangePassword}>
                <input type="password" placeholder="Current Password" required style={{ width: "100%", padding: "10px", margin: "10px 0", borderRadius: "6px", border: "1px solid #ddd" }}
                  onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })} />
                <input type="password" placeholder="New Password" required style={{ width: "100%", padding: "10px", margin: "10px 0", borderRadius: "6px", border: "1px solid #ddd" }}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })} />
                <input type="password" placeholder="Confirm New Password" required style={{ width: "100%", padding: "10px", margin: "10px 0", borderRadius: "6px", border: "1px solid #ddd" }}
                  onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })} />
                <div style={{ display: "flex", gap: "10px", marginTop: "15px" }}>
                  <button type="submit" style={{ flex: 1, padding: "10px", background: "#4f46e5", color: "white", border: "none", borderRadius: "6px", cursor: "pointer" }}>Update</button>
                  <button type="button" onClick={() => setShowPasswordModal(false)} style={{ flex: 1, padding: "10px", background: "#6b7280", color: "white", border: "none", borderRadius: "6px", cursor: "pointer" }}>Cancel</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default StudentProfile;
