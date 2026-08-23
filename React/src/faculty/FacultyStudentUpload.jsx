import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import api from "../utils/api";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./FacultyStudentUpload.css";
import "./FacultyWorkspace.css";

const REQUIRED_FIELDS = ["enrollment", "name", "email", "admissionYear", "academicYear", "className", "division", "semester"];

// Sample row shown in the downloadable template so faculty see the expected
// format (including a real admissionYear) rather than a blank shell.
const TEMPLATE_SAMPLE_ROW = {
  enrollment: "24CE001",
  name: "Aarav Shah",
  email: "aarav.shah24@example.edu",
  contact: "9820011223",
  address: "12 MG Road, Ahmedabad",
  admissionYear: "2024",
  academicYear: "2024",
  className: "CE201",
  division: "A",
  semester: "1"
};

const TEMPLATE_COLUMNS = ["enrollment", "name", "email", "contact", "address", "admissionYear", "academicYear", "className", "division", "semester"];

const COLUMN_LABELS = {
  enrollment: "Enrollment",
  name: "Name",
  email: "Email",
  contact: "Contact",
  address: "Address",
  admissionYear: "Admission Year",
  academicYear: "Academic Year",
  className: "Class",
  division: "Batch",
  semester: "Semester"
};

// Accepts common header spellings/casings from real-world sheets and maps
// them onto the canonical field names the backend expects.
const HEADER_ALIASES = {
  enrollment: "enrollment",
  enrollmentno: "enrollment",
  enrollmentnumber: "enrollment",
  name: "name",
  studentname: "name",
  email: "email",
  emailid: "email",
  contact: "contact",
  phone: "contact",
  mobile: "contact",
  mobilenumber: "contact",
  address: "address",
  admissionyear: "admissionYear",
  admissionyr: "admissionYear",
  year: "admissionYear",
  academicyear: "academicYear",
  academicyr: "academicYear",
  academicyearofstudy: "academicYear",
  currentyear: "academicYear",
  className: "className",
  classname: "className",
  class: "className",
  semester: "semester",
  division: "division",
  div: "division",
  batch: "division"
};

const normalizeHeader = (header) => String(header).trim().toLowerCase().replace(/[\s_]+/g, "");

const buildEmptyRow = () => ({
  enrollment: "",
  name: "",
  email: "",
  contact: "",
  address: "",
  admissionYear: "",
  academicYear: "",
  className: "",
  division: "",
  semester: ""
});

const validateRow = (row) => {
  const errors = {};
  if (!row.enrollment.trim()) errors.enrollment = "Required";
  if (!row.name.trim()) errors.name = "Required";
  if (!row.email.trim()) errors.email = "Required";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email.trim())) errors.email = "Invalid email";
  if (!row.admissionYear.trim()) errors.admissionYear = "Required";
  else if (!/^\d{4}(-\d{2,4})?$/.test(row.admissionYear.trim())) errors.admissionYear = "Use e.g. 2024";
  if (!row.academicYear.trim()) errors.academicYear = "Required";
  else if (!/^\d{4}(-\d{2,4})?$/.test(row.academicYear.trim())) errors.academicYear = "Use e.g. 2024";
  if (!row.className.trim()) errors.className = "Required";
  if (!row.division.trim()) errors.division = "Required";
  if (!row.semester.trim()) errors.semester = "Required";
  else if (!/^[1-8]$/.test(row.semester.trim())) errors.semester = "Use 1-8";
  return errors;
};

const FacultyStudentUpload = () => {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [uploadedBatch, setUploadedBatch] = useState(null);

  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");

  React.useEffect(() => {
    if (!faculty || !faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
    }
  }, [faculty.facultyId, navigate]);

  const rowErrors = useMemo(() => rows.map((row) => validateRow(row)), [rows]);
  const validRowCount = useMemo(
    () => rowErrors.filter((errors) => Object.keys(errors).length === 0).length,
    [rowErrors]
  );
  const duplicateEnrollments = useMemo(() => {
    const counts = {};
    rows.forEach((row) => {
      const key = row.enrollment.trim();
      if (!key) return;
      counts[key] = (counts[key] || 0) + 1;
    });
    return new Set(Object.keys(counts).filter((key) => counts[key] > 1));
  }, [rows]);

  const parseFile = (file) => {
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const workbook = XLSX.read(loadEvent.target.result, { type: "binary" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

      if (!rawRows.length) {
        alert("That file has no rows to import.");
        return;
      }

      const originalHeaders = Object.keys(rawRows[0]);
      const headerMap = {};
      originalHeaders.forEach((header) => {
        const canonical = HEADER_ALIASES[normalizeHeader(header)];
        if (canonical) headerMap[header] = canonical;
      });

      const parsedRows = rawRows.map((raw) => {
        const row = buildEmptyRow();
        Object.entries(raw).forEach(([header, value]) => {
          const canonical = headerMap[header];
          if (!canonical) return;
          row[canonical] = value === undefined || value === null ? "" : String(value).trim();
        });
        return row;
      });

      setRows(parsedRows);
      setResult(null);
    };
    reader.readAsBinaryString(file);
  };

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    setFileName(file.name);
    parseFile(file);
    event.target.value = "";
  };

  const updateCell = (index, field, value) => {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const removeRow = (index) => {
    setRows((current) => current.filter((_, i) => i !== index));
  };

  const addBlankRow = () => {
    setRows((current) => [...current, buildEmptyRow()]);
  };

  // Generates the bulk-upload CSV template client-side (with the
  // admissionYear column + a filled-in sample row) so faculty always get
  // the current expected format straight from the app, instead of an
  // out-of-date copy floating around somewhere.
  const downloadTemplate = () => {
    const header = TEMPLATE_COLUMNS.map((c) => COLUMN_LABELS[c] || c).join(",");
    const csvEscape = (val) => (/[",\n]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val);
    const sampleLine = TEMPLATE_COLUMNS.map((c) => csvEscape(TEMPLATE_SAMPLE_ROW[c] || "")).join(",");
    const csvContent = `${header}\n${sampleLine}\n`;

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "student_bulk_upload_template.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const clearAll = () => {
    if (rows.length && !window.confirm("Clear all previewed rows?")) return;
    setRows([]);
    setFileName("");
    setResult(null);
  };

  const handleUpload = async () => {
    if (!faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
      return;
    }

    if (rows.length === 0) {
      alert("Please select a file first.");
      return;
    }

    const invalidCount = rows.length - validRowCount;
    if (invalidCount > 0) {
      const proceed = window.confirm(
        `${invalidCount} row(s) have missing or invalid fields and will be skipped. Continue with the remaining ${validRowCount} row(s)?`
      );
      if (!proceed) return;
    }

    if (duplicateEnrollments.size > 0) {
      const proceed = window.confirm(
        `${duplicateEnrollments.size} enrollment number(s) are duplicated in this preview. Continue anyway? (duplicates will be reported as skipped by the server)`
      );
      if (!proceed) return;
    }

    const validRows = rows.filter((row, index) => Object.keys(rowErrors[index]).length === 0);

    setLoading(true);
    setResult(null);
    try {
      const response = await api.post("/api/students/bulk-register", { students: validRows });
      setResult({ ok: true, stats: response.data.stats, message: response.data.message });
      // Capture the batch admission year(s) so faculty can jump straight to
      // Student Management pre-filtered to just the students they uploaded.
      const batchYears = [...new Set(validRows.map((r) => r.admissionYear.trim()).filter(Boolean))];
      setUploadedBatch(batchYears.length ? { admissionYears: batchYears } : null);
    } catch (error) {
      console.error("Error upload students:", error);
      const errMsg = error.response?.data?.error || error.response?.data?.message || error.message || "Unknown error";
      setResult({ ok: false, message: errMsg });
      setUploadedBatch(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>Student Upload</strong>
            <span>Bulk import, preview, and edit student records before syncing</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button onClick={() => navigate("/faculty/home")} className="faculty-action-btn">Back to Dashboard</button>
        </div>
      </header>

      <div className="faculty-page-body">
        <section className="faculty-hero">
          <div className="faculty-hero__primary">
            <span className="faculty-hero__eyebrow">Bulk Sync</span>
            <h2>Upload, review, and fix student records before they hit the database.</h2>
            <p>
              Select an Excel or CSV export, then check and edit every row right here — fix a typo,
              fill in a missing admission year, academic year, or semester, or drop a bad row — before anything is synced.
              Semester is taken from your sheet; if left blank, it is calculated automatically from the
              admission year. The academic year decides which feedback and quiz forms these students will see.
            </p>
            <div className="faculty-hero__meta">
              <span className="faculty-chip faculty-chip--teal">{rows.length} row{rows.length === 1 ? "" : "s"} previewed</span>
              <span className="faculty-chip">{validRowCount} ready to sync</span>
              <span className="faculty-chip">Excel / CSV compatible</span>
            </div>
          </div>

          <aside className="faculty-hero__aside">
            <div className="faculty-mini-stat">
              <span>Ready to Sync</span>
              <strong>{validRowCount}</strong>
              <p>Rows with all required fields filled in correctly.</p>
            </div>
            <div className="faculty-mini-stat">
              <span>Needs Attention</span>
              <strong>{rows.length - validRowCount}</strong>
              <p>Rows missing a required field or with an invalid value.</p>
            </div>
          </aside>
        </section>

        <section className="faculty-surface upload-dropzone-surface">
          <div className="upload-icon-box">📂</div>
          <h3>Select Student Registry File</h3>
          <p>Include enrollment, name, email, admission year, academic year, class, batch, and semester — see the checklist for the expected columns.</p>

          <div className="drop-zone-mock">
            <input type="file" onChange={handleFileUpload} id="file-input" accept=".csv,.xlsx,.xls" hidden />
            <label htmlFor="file-input" className="file-label">
              {rows.length > 0 ? "Replace Selected File" : "Select Excel / CSV File"}
            </label>
            <button type="button" className="faculty-ghost-btn" onClick={downloadTemplate}>
              Download Template
            </button>
            {fileName ? <div className="upload-filename">{fileName}</div> : null}
          </div>

          <div className="upload-guidelines">
            {REQUIRED_FIELDS.map((field) => (
              <span key={field} className="upload-guideline-chip">{COLUMN_LABELS[field]}</span>
            ))}
            <span className="upload-guideline-chip upload-guideline-chip--optional">Contact (optional)</span>
            <span className="upload-guideline-chip upload-guideline-chip--optional">Address (optional)</span>
          </div>
        </section>

        {rows.length > 0 ? (
          <section className="faculty-surface upload-preview-surface">
            <div className="faculty-section-head">
              <div>
                <h3>Preview &amp; Edit</h3>
                <p>Fix any highlighted cell directly in the table, or remove a row entirely before syncing.</p>
              </div>
              <div className="upload-preview-actions">
                <button className="faculty-ghost-btn" onClick={addBlankRow} type="button">+ Add Row</button>
                <button className="faculty-secondary-btn" onClick={clearAll} type="button">Clear All</button>
              </div>
            </div>

            <div className="faculty-table-wrap upload-preview-table-wrap">
              <table className="faculty-table upload-preview-table">
                <thead>
                  <tr>
                    <th>#</th>
                    {REQUIRED_FIELDS.concat(["contact", "address"]).map((field) => (
                      <th key={field}>{COLUMN_LABELS[field]}</th>
                    ))}
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const errors = rowErrors[index];
                    const isDuplicate = row.enrollment.trim() && duplicateEnrollments.has(row.enrollment.trim());
                    return (
                      <tr key={index} className={Object.keys(errors).length || isDuplicate ? "upload-row--invalid" : ""}>
                        <td className="upload-row-index">{index + 1}</td>
                        {REQUIRED_FIELDS.concat(["contact", "address"]).map((field) => (
                          <td key={field}>
                            <input
                              className={`upload-cell-input ${errors[field] || (field === "enrollment" && isDuplicate) ? "upload-cell-input--error" : ""}`}
                              value={row[field]}
                              placeholder={field === "admissionYear" || field === "academicYear" ? "e.g. 2024" : ""}
                              onChange={(event) => updateCell(index, field, event.target.value)}
                            />
                            {errors[field] ? <span className="upload-cell-error">{errors[field]}</span> : null}
                            {field === "enrollment" && isDuplicate ? <span className="upload-cell-error">Duplicate</span> : null}
                          </td>
                        ))}
                        <td>
                          <button className="upload-row-remove" onClick={() => removeRow(index)} type="button">✕</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="upload-actions">
              <button onClick={handleUpload} disabled={loading || rows.length === 0} className="faculty-action-btn">
                {loading ? "Processing..." : `Sync ${validRowCount} Student${validRowCount === 1 ? "" : "s"}`}
              </button>
              <button onClick={() => navigate("/faculty/home")} className="faculty-secondary-btn">Cancel</button>
            </div>
          </section>
        ) : null}

        {result ? (
          <section className={`faculty-surface upload-result-card ${result.ok ? "upload-result-card--ok" : "upload-result-card--error"}`}>
            <h3>{result.ok ? "Sync Complete" : "Sync Failed"}</h3>
            <p>{result.message}</p>
            {result.ok ? (
              <div className="upload-result-stats">
                <span className="faculty-pill faculty-pill--success">Created: {result.stats.created}</span>
                <span className="faculty-pill faculty-pill--pending">Skipped (already exists): {result.stats.skipped}</span>
                {result.stats.errors?.length ? (
                  <span className="faculty-pill upload-pill--error">Errors: {result.stats.errors.length}</span>
                ) : null}
                {result.stats.emailFailed?.length ? (
                  <span className="faculty-pill upload-pill--error">Email failures: {result.stats.emailFailed.length}</span>
                ) : null}
              </div>
            ) : null}
            <div className="upload-actions">
              <button className="faculty-action-btn" onClick={() => navigate("/faculty/home")}>Back to Dashboard</button>
              {result.ok ? (
                <>
                  <button
                    className="faculty-secondary-btn"
                    onClick={() => {
                      const firstYear = uploadedBatch?.admissionYears?.[0];
                      navigate(firstYear
                        ? `/faculty/manage-students?admissionYear=${encodeURIComponent(firstYear)}`
                        : "/faculty/manage-students");
                    }}
                  >
                    Review in Student Management →
                  </button>
                  <button className="faculty-secondary-btn" onClick={clearAll}>Upload Another File</button>
                </>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
};

export default FacultyStudentUpload;
