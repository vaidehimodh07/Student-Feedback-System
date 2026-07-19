import React, { useEffect, useState } from "react";
import api from "../utils/api";
import rcti from "../assets/rcti.png";
import "./StudentApproval.css";

const SEMESTERS = [1, 2, 3, 4, 5, 6];

const StudentApproval = () => {
  const [students, setStudents] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [pendingSem, setPendingSem] = useState("");
  const [savingId, setSavingId] = useState(null);

  const loadStudents = async () => {
    const res = await api.get("/api/students");
    setStudents(res.data);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadStudents();
  }, []);

  const approveStudent = async (id) => {
    await api.put(`/api/students/approve/${id}`);
    loadStudents();
  };

  const startEditingSemester = (student) => {
    setEditingId(student.id);
    setPendingSem(String(student.semester || 1));
  };

  const cancelEditingSemester = () => {
    setEditingId(null);
    setPendingSem("");
  };

  // Detained (held back a year) students need a manual semester correction —
  // admissionYear auto-calc has no way to know a student repeated a year,
  // so this sets the semester by hand and locks it (semesterManualOverride)
  // so the auto-sync on login/fetch stops overwriting the correction.
  const saveDetainedSemester = async (id) => {
    setSavingId(id);
    try {
      await api.put(`/api/students/set-semester/${id}`, {
        semester: pendingSem,
      });
      await loadStudents();
      cancelEditingSemester();
    } catch (err) {
      alert(
        err?.response?.data?.error || "Failed to update semester. Try again."
      );
    } finally {
      setSavingId(null);
    }
  };

  // Hands control back to the admissionYear auto-calc, e.g. once a
  // previously-detained student has caught back up.
  const clearOverride = async (id) => {
    setSavingId(id);
    try {
      await api.put(`/api/students/set-semester/${id}`, {
        clearOverride: true,
      });
      await loadStudents();
    } catch (err) {
      alert(
        err?.response?.data?.error || "Failed to clear override. Try again."
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      {/* NAVBAR */}
      <div className="faculty-navbar">
        <img src={rcti} alt="RCTI" />
        <h3>Student Tracker</h3>
      </div>

      <div className="approval-container">
        <table>
          <thead>
            <tr>
              <th>Enrollment</th>
              <th>Name</th>
              <th>Admission Year</th>
              <th>Semester</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {students.map((s) => (
              <tr key={s.id}>
                <td>{s.enrollment}</td>
                <td>{s.name}</td>
                <td>{s.admissionYear || "—"}</td>
                <td>
                  {editingId === s.id ? (
                    <div className="semester-edit">
                      <select
                        value={pendingSem}
                        onChange={(e) => setPendingSem(e.target.value)}
                      >
                        {SEMESTERS.map((n) => (
                          <option key={n} value={n}>
                            Sem {n}
                          </option>
                        ))}
                      </select>
                      <button
                        className="sa-btn sa-btn--save"
                        disabled={savingId === s.id}
                        onClick={() => saveDetainedSemester(s.id)}
                      >
                        {savingId === s.id ? "Saving…" : "Save"}
                      </button>
                      <button
                        className="sa-btn sa-btn--cancel"
                        disabled={savingId === s.id}
                        onClick={cancelEditingSemester}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="semester-display">
                      <span>Sem {s.semester}</span>
                      {s.semesterManualOverride && (
                        <span
                          className="sa-chip sa-chip--teal"
                          title="Manually set — auto-progression is paused for this student"
                        >
                          Detained
                        </span>
                      )}
                    </div>
                  )}
                </td>
                <td>{s.approved ? "Approved" : "Pending"}</td>
                <td className="sa-actions">
                  {!s.approved && (
                    <button className="sa-btn" onClick={() => approveStudent(s.id)}>
                      Approve
                    </button>
                  )}
                  {editingId !== s.id && (
                    <button
                      className="sa-btn sa-btn--outline"
                      onClick={() => startEditingSemester(s)}
                    >
                      Fix Semester
                    </button>
                  )}
                  {s.semesterManualOverride && (
                    <button
                      className="sa-btn sa-btn--outline"
                      disabled={savingId === s.id}
                      onClick={() => clearOverride(s.id)}
                    >
                      Resume Auto
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default StudentApproval;
