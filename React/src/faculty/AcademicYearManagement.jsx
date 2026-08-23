import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import rcti from "../assets/rcti.png";
import "./AcademicYearManagement.css";
import "./FacultyWorkspace.css";

const AcademicYearManagement = () => {
  const navigate = useNavigate();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");

  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [settingCurrent, setSettingCurrent] = useState(null);

  // New year form state
  const [showForm, setShowForm] = useState(false);
  const [newYear, setNewYear] = useState("");
  const [setAsCurrent, setSetAsCurrent] = useState(true);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    if (!faculty?.facultyId) {
      navigate("/faculty-login");
    }
  }, [navigate]);

  const fetchYears = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/academic-years");
      setYears(res.data);
    } catch (err) {
      console.error("Failed to fetch academic years:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchYears();
  }, [fetchYears]);

  // Auto-generate year label from input, e.g. "2026" → "2026-27"
  const handleYearInput = (value) => {
    setNewYear(value);
    setPreview(null);
  };

  // Normalize helper: "2026" → "2026-27", "2026-27" → "2026-27"
  const normalizeYear = (raw) => {
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2,4}$/.test(trimmed)) return trimmed;
    if (/^\d{4}$/.test(trimmed)) {
      const start = parseInt(trimmed);
      const end = (start + 1).toString().slice(-2);
      return `${start}-${end}`;
    }
    return trimmed;
  };

  const handlePreview = async () => {
    const normalized = normalizeYear(newYear);
    if (!normalized || !/^\d{4}-\d{2,4}$/.test(normalized)) {
      alert("Please enter a valid year like 2026 or 2026-27");
      return;
    }
    try {
      setPreviewLoading(true);
      const res = await api.get("/api/academic-years/preview-promotion", {
        params: { year: normalized }
      });
      setPreview({ ...res.data, normalizedYear: normalized });
    } catch (err) {
      console.error("Preview failed:", err);
      alert("Could not fetch promotion preview.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!preview) {
      alert("Please click Preview first to see the impact before creating.");
      return;
    }

    const confirmed = window.confirm(
      `Create Academic Year ${preview.normalizedYear}?\n\n` +
      `• ${preview.willPromote} student(s) will be promoted to the next semester\n` +
      `• ${preview.willGraduate} student(s) will be marked as Graduated (Semester 6 → completed)\n` +
      `• ${preview.willSkip} student(s) will be unchanged\n\n` +
      `This action cannot be undone.`
    );
    if (!confirmed) return;

    setCreating(true);
    try {
      const res = await api.post("/api/academic-years", {
        year: preview.normalizedYear,
        setAsCurrent
      });
      alert(res.data.message);
      setShowForm(false);
      setNewYear("");
      setPreview(null);
      await fetchYears();
    } catch (err) {
      const msg = err.response?.data?.error || err.message;
      alert(`Failed to create academic year: ${msg}`);
    } finally {
      setCreating(false);
    }
  };

  const handleSetCurrent = async (id, year) => {
    if (!window.confirm(`Mark "${year}" as the current active academic year?`)) return;
    setSettingCurrent(id);
    try {
      await api.put(`/api/academic-years/${id}/set-current`);
      await fetchYears();
    } catch (err) {
      alert("Failed to set current year.");
    } finally {
      setSettingCurrent(null);
    }
  };

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>Academic Year Management</strong>
            <span>Create years and auto-promote students to their correct semester</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button
            className="faculty-action-btn"
            onClick={() => { setShowForm(true); setPreview(null); setNewYear(""); }}
          >
            + Add Academic Year
          </button>
          <button className="faculty-secondary-btn" onClick={() => navigate("/faculty/home")}>
            Back to Dashboard
          </button>
        </div>
      </header>

      <div className="faculty-page-body">
        {/* Hero */}
        <section className="faculty-hero">
          <div className="faculty-hero__primary">
            <span className="faculty-hero__eyebrow">Academic Calendar</span>
            <h2>Manage Academic Years &amp; Student Progression</h2>
            <p>
              When you create a new academic year, the system automatically calculates and updates every
              student's current semester based on their admission year. Students who have completed
              Semester 6 are automatically marked as Graduated.
            </p>
            <div className="faculty-hero__meta">
              <span className="faculty-chip faculty-chip--teal">{years.length} year{years.length !== 1 ? "s" : ""} configured</span>
              <span className="faculty-chip">{years.find(y => y.is_current)?.year || "No current year set"}</span>
            </div>
          </div>
          <aside className="faculty-hero__aside">
            <div className="faculty-mini-stat">
              <span>Progression Rule</span>
              <strong>2 sem / year</strong>
              <p>Each academic year advances a student by 2 semesters (max: Semester 6).</p>
            </div>
            <div className="faculty-mini-stat">
              <span>After Sem 6</span>
              <strong>Graduated</strong>
              <p>Students are marked Graduated and preserved in the DB for history.</p>
            </div>
          </aside>
        </section>

        {/* Create Year Form */}
        {showForm && (
          <section className="faculty-surface aym-form-card">
            <div className="faculty-section-head">
              <div>
                <h3>Create New Academic Year</h3>
                <p>Enter the start year (e.g. 2026) or the full format (2026-27). Preview the impact before confirming.</p>
              </div>
              <button className="faculty-ghost-btn" onClick={() => { setShowForm(false); setPreview(null); }}>
                Cancel
              </button>
            </div>

            <div className="aym-form-fields">
              <div className="faculty-field">
                <label>Academic Year</label>
                <input
                  type="text"
                  value={newYear}
                  onChange={(e) => handleYearInput(e.target.value)}
                  placeholder="e.g. 2026 or 2026-27"
                  className="aym-year-input"
                />
                {newYear && /^\d{4}$/.test(newYear.trim()) && (
                  <small className="aym-hint">Will be saved as: {normalizeYear(newYear)}</small>
                )}
              </div>
              <div className="aym-checkbox-field">
                <label>
                  <input
                    type="checkbox"
                    checked={setAsCurrent}
                    onChange={(e) => setSetAsCurrent(e.target.checked)}
                  />
                  Set as current active academic year
                </label>
              </div>
            </div>

            <div className="aym-form-actions">
              <button
                className="faculty-secondary-btn"
                onClick={handlePreview}
                disabled={previewLoading || !newYear.trim()}
              >
                {previewLoading ? "Calculating..." : "Preview Impact"}
              </button>
            </div>

            {/* Promotion Preview */}
            {preview && (
              <div className="aym-preview-box">
                <h4>Promotion Preview for <strong>{preview.normalizedYear}</strong></h4>
                <div className="aym-preview-stats">
                  <div className="aym-stat aym-stat--promote">
                    <span className="aym-stat-number">{preview.willPromote}</span>
                    <span className="aym-stat-label">Students will be promoted</span>
                  </div>
                  <div className="aym-stat aym-stat--graduate">
                    <span className="aym-stat-number">{preview.willGraduate}</span>
                    <span className="aym-stat-label">Students will graduate (Sem 6 complete)</span>
                  </div>
                  <div className="aym-stat aym-stat--skip">
                    <span className="aym-stat-number">{preview.willSkip}</span>
                    <span className="aym-stat-label">Students unchanged (no admission year or overridden)</span>
                  </div>
                </div>
                <p className="aym-preview-note">
                  ⚠ This action is irreversible. Previously submitted feedback data is not affected.
                </p>
                <button
                  className="faculty-action-btn aym-create-btn"
                  onClick={handleCreate}
                  disabled={creating}
                >
                  {creating ? "Creating..." : `Create Academic Year ${preview.normalizedYear}`}
                </button>
              </div>
            )}
          </section>
        )}

        {/* Academic Years List */}
        <section className="faculty-surface">
          <div className="faculty-section-head">
            <div>
              <h3>All Academic Years</h3>
              <p>The current year is highlighted. Use "Set as Current" to change the active year.</p>
            </div>
          </div>

          {loading ? (
            <div className="aym-loading">Loading academic years...</div>
          ) : years.length === 0 ? (
            <div className="faculty-empty-card">
              No academic years configured yet. Click "Add Academic Year" to get started.
            </div>
          ) : (
            <div className="aym-year-list">
              {years.map((yr) => (
                <div key={yr.id} className={`aym-year-card ${yr.is_current ? "aym-year-card--current" : ""}`}>
                  <div className="aym-year-card__info">
                    <div className="aym-year-card__header">
                      <h4>{yr.year}</h4>
                      {yr.is_current && <span className="aym-badge-current">Current</span>}
                    </div>
                    <p>{yr.label || `Academic Year ${yr.year}`}</p>
                    <small>Added: {yr.created_at ? new Date(yr.created_at).toLocaleDateString("en-IN") : "–"}</small>
                  </div>
                  <div className="aym-year-card__actions">
                    {!yr.is_current && (
                      <button
                        className="faculty-secondary-btn aym-set-btn"
                        onClick={() => handleSetCurrent(yr.id, yr.year)}
                        disabled={settingCurrent === yr.id}
                      >
                        {settingCurrent === yr.id ? "Setting..." : "Set as Current"}
                      </button>
                    )}
                    <button
                      className="faculty-ghost-btn"
                      onClick={() => navigate(`/faculty/view-feedback?academicYear=${yr.year}`)}
                    >
                      View Feedback
                    </button>
                    <button
                      className="faculty-ghost-btn"
                      onClick={() => navigate(`/faculty/indirect-attainment-analytics?academicYear=${yr.year}`)}
                    >
                      View CO Reports
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Semester Progression Table */}
        <section className="faculty-surface">
          <div className="faculty-section-head">
            <div>
              <h3>Semester Progression Reference</h3>
              <p>How semesters are calculated automatically for each batch.</p>
            </div>
          </div>
          <div className="faculty-table-wrap">
            <table className="faculty-table">
              <thead>
                <tr>
                  <th>Admission Year</th>
                  <th>2024-25</th>
                  <th>2025-26</th>
                  <th>2026-27</th>
                  <th>2027-28</th>
                  <th>2028-29</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { adm: "2024-25", sems: [1, 3, 5, "Graduated", "Graduated"] },
                  { adm: "2025-26", sems: ["-", 1, 3, 5, "Graduated"] },
                  { adm: "2026-27", sems: ["-", "-", 1, 3, 5] },
                  { adm: "2027-28", sems: ["-", "-", "-", 1, 3] },
                ].map((row) => (
                  <tr key={row.adm}>
                    <td><strong>{row.adm}</strong></td>
                    {row.sems.map((s, i) => (
                      <td key={i} className={s === "Graduated" ? "aym-cell--grad" : s === "-" ? "aym-cell--na" : "aym-cell--active"}>
                        {s === "Graduated" ? "🎓 Grad" : s === "-" ? "–" : `Sem ${s}`}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

export default AcademicYearManagement;
