import React, { useEffect, useState, useMemo } from "react";
import api from "../utils/api";
import { useNavigate, useLocation } from "react-router-dom";
import rcti from "../assets/rcti.png";
import { SkeletonCard } from "../components/Skeleton";
import { withMinimumDelay } from "../utils/withMinimumDelay";
import "./StudentManagement.css";
import "./FacultyWorkspace.css";

const StudentManagement = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");

  const urlParams = new URLSearchParams(location.search);
  const initialAdmissionYear = urlParams.get("admissionYear") || "";
  const initialSemester = urlParams.get("semester") || "";

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [semesters, setSemesters] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);

  const [filterSemester, setFilterSemester] = useState(initialSemester);
  const [filterClass, setFilterClass] = useState("");
  const [filterDivision, setFilterDivision] = useState("");
  const [filterAdmissionYear, setFilterAdmissionYear] = useState(initialAdmissionYear);
  const [searchQuery, setSearchQuery] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editSemester, setEditSemester] = useState("");
  const [editClassName, setEditClassName] = useState("");
  const [editDivision, setEditDivision] = useState("");
  const [editAcademicYear, setEditAcademicYear] = useState("");
  const [saving, setSaving] = useState(false);

  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkSemester, setBulkSemester] = useState("");
  const [bulkClassName, setBulkClassName] = useState("");
  const [bulkDivision, setBulkDivision] = useState("");
  const [bulkAcademicYear, setBulkAcademicYear] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);

  useEffect(() => {
    if (!faculty?.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
    }
  }, [faculty.facultyId, navigate]);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [studentsRes, semestersRes, yearsRes] = await withMinimumDelay(
          Promise.all([
            api.get("/api/students"),
            api.get("/api/students/semesters"),
            api.get("/api/academic-years")
          ])
        );
        setStudents(studentsRes.data || []);
        setSemesters(semestersRes.data || []);
        setAcademicYears((yearsRes.data || []).map((y) => y.year));
        if (semestersRes.data?.length > 0 && !initialSemester && !initialAdmissionYear) {
          setFilterSemester(semestersRes.data[0]);
        }
      } catch (err) {
        console.error("Failed to load students:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const refreshSemesters = async () => {
    try {
      const res = await api.get("/api/students/semesters");
      setSemesters(res.data || []);
    } catch {
      // keep the existing list if the refresh fails
    }
  };

  const classOptions = useMemo(() => {
    const list = students
      .filter((s) => !filterSemester || String(s.semester) === String(filterSemester))
      .map((s) => s.className)
      .filter(Boolean);
    return [...new Set(list)].sort();
  }, [students, filterSemester]);

  const divisionOptions = useMemo(() => {
    const list = students
      .filter((s) => !filterSemester || String(s.semester) === String(filterSemester))
      .filter((s) => !filterClass || s.className === filterClass)
      .map((s) => s.division)
      .filter(Boolean);
    return [...new Set(list)].sort();
  }, [students, filterSemester, filterClass]);

  const admissionYearOptions = useMemo(() => {
    const list = students.map((s) => s.admissionYear).filter(Boolean);
    return [...new Set(list)].sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (filterSemester && String(s.semester) !== String(filterSemester)) return false;
      if (filterClass && s.className !== filterClass) return false;
      if (filterDivision && s.division !== filterDivision) return false;
      if (filterAdmissionYear && s.admissionYear !== filterAdmissionYear) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchFields = [s.enrollment, s.name, s.email, s.className, s.division, s.academicYear].filter(Boolean);
        if (!matchFields.some((f) => String(f).toLowerCase().includes(q))) return false;
      }
      return true;
    });
  }, [students, filterSemester, filterClass, filterDivision, filterAdmissionYear, searchQuery]);

  const startEdit = (student) => {
    setEditingId(student.id);
    setEditSemester(String(student.semester || ""));
    setEditClassName(student.className || "");
    setEditDivision(student.division || "");
    setEditAcademicYear(student.academicYear || "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditSemester("");
    setEditClassName("");
    setEditDivision("");
    setEditAcademicYear("");
  };

  const saveStudent = async (studentId) => {
    if (!editSemester || editSemester === "") {
      alert("Please select a semester.");
      return;
    }
    const semNum = parseInt(editSemester, 10);
    if (semNum < 1 || semNum > 6) {
      alert("Semester must be between 1 and 6.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        semester: String(semNum),
        className: editClassName,
        division: editDivision,
        academicYear: editAcademicYear
      };
      const response = await api.put(`/api/students/update/${studentId}`, payload);
      const updated = response.data || {};
      setStudents((prev) =>
        prev.map((s) =>
          s.id === studentId ? { ...s, ...updated } : s
        )
      );
      setEditingId(null);
      setEditSemester("");
      setEditClassName("");
      setEditDivision("");
      setEditAcademicYear("");
      refreshSemesters();
    } catch (err) {
      alert("Failed to update student: " + (err.response?.data?.error || err.message));
    } finally {
      setSaving(false);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredStudents.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredStudents.map((s) => s.id)));
    }
  };

  const bulkUpdateStudents = async () => {
    const hasSemester = bulkSemester !== "";
    const hasClassName = bulkClassName.trim() !== "";
    const hasDivision = bulkDivision.trim() !== "";
    const hasAcademicYear = bulkAcademicYear !== "";
    if (!hasSemester && !hasClassName && !hasDivision && !hasAcademicYear) {
      alert("Provide at least one field (semester, class, batch, or academic year) for bulk update.");
      return;
    }
    if (selectedIds.size === 0) {
      alert("Select at least one student.");
      return;
    }

    const confirmed = window.confirm(
      `Apply changes to ${selectedIds.size} student(s)?`
    );
    if (!confirmed) return;

    setBulkSaving(true);
    let successCount = 0;
    let failCount = 0;

    for (const id of selectedIds) {
      try {
        const payload = {};
        if (hasSemester) payload.semester = bulkSemester;
        if (hasClassName) payload.className = bulkClassName.trim();
        if (hasDivision) payload.division = bulkDivision.trim();
        if (hasAcademicYear) payload.academicYear = bulkAcademicYear;
        await api.put(`/api/students/update/${id}`, payload);
        successCount++;
      } catch {
        failCount++;
      }
    }

    if (successCount > 0) {
      setStudents((prev) =>
        prev.map((s) =>
          selectedIds.has(s.id)
            ? {
                ...s,
                ...(hasSemester ? { semester: bulkSemester, semesterManualOverride: true } : {}),
                ...(hasClassName ? { className: bulkClassName.trim() } : {}),
                ...(hasDivision ? { division: bulkDivision.trim() } : {}),
                ...(hasAcademicYear ? { academicYear: bulkAcademicYear } : {})
              }
            : s
        )
      );
    }

    setSelectedIds(new Set());
    setBulkSemester("");
    setBulkClassName("");
    setBulkDivision("");
    setBulkAcademicYear("");
    setBulkSaving(false);
    refreshSemesters();
    alert(`Bulk update done. ${successCount} updated, ${failCount} failed.`);
  };

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>Student Management</strong>
            <span>View, filter, and manage student semesters after upload</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button onClick={() => navigate("/faculty/upload-students")} className="faculty-secondary-btn">
            Upload Students
          </button>
          <button onClick={() => navigate("/faculty/home")} className="faculty-action-btn">
            Back to Dashboard
          </button>
        </div>
      </header>

      <div className="faculty-page-body">
        <section className="faculty-hero">
          <div className="faculty-hero__primary">
            <span className="faculty-hero__eyebrow">Student Registry</span>
            <h2>Manage Uploaded Students &amp; Semesters</h2>
            <p>
              View all uploaded students, filter by semester, class, or batch, and manually
              correct individual student semesters when needed. Manual overrides prevent the system
              from auto-advancing that student.
            </p>
            <div className="faculty-hero__meta">
              <span className="faculty-chip faculty-chip--teal">{filteredStudents.length} student{filteredStudents.length === 1 ? "" : "s"}</span>
              <span className="faculty-chip">{students.filter((s) => s.status === "graduated").length} graduated</span>
            </div>
          </div>
          <aside className="faculty-hero__aside">
            <div className="faculty-mini-stat">
              <span>Total Students</span>
              <strong>{students.length}</strong>
              <p>All uploaded student records in the system.</p>
            </div>
            <div className="faculty-mini-stat">
              <span>Active</span>
              <strong>{students.filter((s) => s.status !== "graduated").length}</strong>
              <p>Students not yet graduated (available for feedback).</p>
            </div>
          </aside>
        </section>

        <section className="faculty-surface sm-filter-card">
          <div className="faculty-field-grid">
            <div className="faculty-field">
              <label>Search</label>
              <input
                type="text"
                placeholder="Enrollment, name, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="faculty-field">
              <label>Semester</label>
              <select value={filterSemester} onChange={(e) => { setFilterSemester(e.target.value); setFilterClass(""); setFilterDivision(""); }}>
                <option value="">All Semesters</option>
                {semesters.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="faculty-field">
              <label>Class</label>
              <select value={filterClass} onChange={(e) => { setFilterClass(e.target.value); setFilterDivision(""); }}>
                <option value="">All Classes</option>
                {classOptions.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="faculty-field">
              <label>Batch</label>
              <select value={filterDivision} onChange={(e) => setFilterDivision(e.target.value)}>
                <option value="">All Batches</option>
                {divisionOptions.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="faculty-field">
              <label>Admission Year</label>
              <select value={filterAdmissionYear} onChange={(e) => setFilterAdmissionYear(e.target.value)}>
                <option value="">All Years</option>
                {admissionYearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
        </section>

        {selectedIds.size > 0 && (
          <section className="faculty-surface sm-bulk-bar">
            <span>{selectedIds.size} student(s) selected</span>
            <select value={bulkSemester} onChange={(e) => setBulkSemester(e.target.value)}>
              <option value="">Semester (no change)</option>
              {["1", "2", "3", "4", "5", "6"].map((s) => <option key={s} value={s}>Semester {s}</option>)}
            </select>
            <input
              type="text"
              placeholder="Class (e.g. 51)"
              value={bulkClassName}
              onChange={(e) => setBulkClassName(e.target.value)}
            />
            <input
              type="text"
              placeholder="Batch (e.g. 512)"
              value={bulkDivision}
              onChange={(e) => setBulkDivision(e.target.value)}
            />
            <select value={bulkAcademicYear} onChange={(e) => setBulkAcademicYear(e.target.value)}>
              <option value="">Academic Year (no change)</option>
              {academicYears.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <button className="faculty-action-btn" onClick={bulkUpdateStudents} disabled={bulkSaving}>
              {bulkSaving ? "Saving..." : "Bulk Update"}
            </button>
            <button className="faculty-ghost-btn" onClick={() => setSelectedIds(new Set())}>Clear Selection</button>
          </section>
        )}

        <section className="faculty-surface sm-table-surface">
          {loading ? (
            <>
              <SkeletonCard lines={3} />
              <SkeletonCard lines={3} />
              <SkeletonCard lines={3} />
            </>
          ) : filteredStudents.length === 0 ? (
            <div className="faculty-empty-card">
              No students found matching the current filters.
            </div>
          ) : (
            <div className="faculty-table-wrap sm-table-wrap">
              <table className="faculty-table sm-student-table">
                <thead>
                  <tr>
                    <th className="sm-th-check">
                      <input
                        type="checkbox"
                        checked={selectedIds.size === filteredStudents.length && filteredStudents.length > 0}
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th>Enrollment</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Admission Year</th>
                    <th>Academic Year</th>
                    <th>Class</th>
                    <th>Batch</th>
                    <th>Semester</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student) => (
                    <tr
                      key={student.id}
                      className={`${student.status === "graduated" ? "sm-row--graduated" : ""} ${selectedIds.has(student.id) ? "sm-row--selected" : ""}`}
                    >
                      <td className="sm-td-check">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(student.id)}
                          onChange={() => toggleSelect(student.id)}
                        />
                      </td>
                      <td className="sm-td-mono">{student.enrollment}</td>
                      <td>{student.name}</td>
                      <td className="sm-td-muted">{student.email}</td>
                      <td>{student.admissionYear || "–"}</td>
                      <td>{student.academicYear || "–"}</td>
                      <td>
                        {editingId === student.id ? (
                          <input
                            type="text"
                            className="sm-inline-input"
                            value={editClassName}
                            onChange={(e) => setEditClassName(e.target.value)}
                            placeholder="Class"
                          />
                        ) : (
                          student.className || "–"
                        )}
                      </td>
                      <td>
                        {editingId === student.id ? (
                          <input
                            type="text"
                            className="sm-inline-input"
                            value={editDivision}
                            onChange={(e) => setEditDivision(e.target.value)}
                            placeholder="Batch"
                          />
                        ) : (
                          student.division || "–"
                        )}
                      </td>
                      <td>
                        {editingId === student.id ? (
                          <div className="sm-inline-edit">
                            <select value={editAcademicYear} onChange={(e) => setEditAcademicYear(e.target.value)}>
                              <option value="">Academic Year (not set)</option>
                              {academicYears.map((y) => <option key={y} value={y}>{y}</option>)}
                            </select>
                            <select value={editSemester} onChange={(e) => setEditSemester(e.target.value)}>
                              {["1", "2", "3", "4", "5", "6"].map((s) => (
                                <option key={s} value={s}>Semester {s}</option>
                              ))}
                            </select>
                            <button
                              className="sm-save-btn"
                              onClick={() => saveStudent(student.id)}
                              disabled={saving}
                            >
                              {saving ? "..." : "Save"}
                            </button>
                            <button className="sm-cancel-btn" onClick={cancelEdit}>Cancel</button>
                          </div>
                        ) : (
                          <span>Sem {student.semester || "–"}</span>
                        )}
                      </td>
                      <td>
                        {student.status === "graduated" ? (
                          <span className="sm-badge-graduated">Graduated</span>
                        ) : (
                          <span className="sm-badge-active">Active</span>
                        )}
                      </td>
                      <td>
                        {editingId === student.id ? null : (
                          <div className="sm-actions">
                            <button
                              className="sm-action-btn"
                              onClick={() => startEdit(student)}
                              disabled={student.status === "graduated"}
                            >
                              Edit
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default StudentManagement;
