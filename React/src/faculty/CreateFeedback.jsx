import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import api from "../utils/api";
import { useNavigate, useLocation } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./CreateFeedback.css";
import "./FacultyWorkspace.css";

const semesterSubjects = {
  "Sem 1": ["Mathematics 1", "Physics", "Basic Programming"],
  "Sem 2": ["Mathematics 2", "Chemistry", "OOP"],
  "Sem 3": ["Data Structures", "DBMS", "Digital Logic"],
  "Sem 4": ["Operating System", "Computer Networks", "Java"],
  "Sem 5": ["Web Technology", "Software Engineering", "Python"],
  "Sem 6": ["AI", "Machine Learning", "Project"]
};

const CreateFeedback = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");

  const editMode = location.state?.editMode;
  const feedbackData = location.state?.feedbackData;

  const [feedbackType, setFeedbackType] = useState("indirect-attainment");
  const [semester, setSemester] = useState("");
  const [subject, setSubject] = useState("");
  const [academicYear, setAcademicYear] = useState(""); // new: which academic year this feedback belongs to
  const [academicTerm, setAcademicTerm] = useState("");
  const [className, setClassName] = useState("");
  const [division, setDivision] = useState("");
  const [questions, setQuestions] = useState([{ question: "", type: "rating" }]);
  const [availableClasses, setAvailableClasses] = useState([]);
  const [classesLoading, setClassesLoading] = useState(false);
  const [availableDivisions, setAvailableDivisions] = useState([]);
  const [divisionsLoading, setDivisionsLoading] = useState(false);

  // Forms of the currently selected type available to copy questions from
  const [copyPickerOpen, setCopyPickerOpen] = useState(false);
  const [copyableForms, setCopyableForms] = useState([]);
  const [copyableFormsLoading, setCopyableFormsLoading] = useState(false);

  // While true, Semester and Subject are locked to the values of the source
  // form that was just copied. Set on a successful copy and cleared the moment
  // a different creation method is picked (manual entry, Excel import, etc.).
  const [copyModeActive, setCopyModeActive] = useState(false);

  // Dynamic academic years from the database
  const [academicYears, setAcademicYears] = useState([]);
  const [academicYearsLoading, setAcademicYearsLoading] = useState(true);
  const academicTerms = ["Odd", "Even"];

  // Load academic years from DB (replaces the old hardcoded array)
  useEffect(() => {
    api
      .get("/api/academic-years")
      .then((res) => {
        setAcademicYears(res.data || []);
        // Pre-select the current active year if present
        const current = (res.data || []).find((y) => y.is_current);
        if (current && !editMode) {
          setAcademicYear(current.year);
        }
      })
      .catch((err) => console.error("Failed to load academic years:", err))
      .finally(() => setAcademicYearsLoading(false));
  }, []);

  // Fetch the real classNames for the selected semester from the students
  // table instead of relying on a hardcoded IT61/IT62/IT63-style list that
  // never matched what was actually uploaded for students.
  useEffect(() => {
    if (!semester) {
      setAvailableClasses([]);
      return;
    }

    let cancelled = false;
    setClassesLoading(true);

    api
      .get("/api/students/classes", { params: { semester } })
      .then((response) => {
        if (!cancelled) setAvailableClasses(response.data || []);
      })
      .catch((error) => {
        console.error("Error fetching classes for semester:", error);
        if (!cancelled) setAvailableClasses([]);
      })
      .finally(() => {
        if (!cancelled) setClassesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [semester]);

  // Fetch the real divisions (e.g. 411/412) for the selected class, not the
  // class values themselves.
  useEffect(() => {
    if (!semester || !className) {
      setAvailableDivisions([]);
      return;
    }

    let cancelled = false;
    setDivisionsLoading(true);

    api
      .get("/api/students/divisions", { params: { semester, className } })
      .then((response) => {
        if (!cancelled) setAvailableDivisions(response.data || []);
      })
      .catch((error) => {
        console.error("Error fetching divisions for class:", error);
        if (!cancelled) setAvailableDivisions([]);
      })
      .finally(() => {
        if (!cancelled) setDivisionsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [semester, className]);

  useEffect(() => {
    if (!faculty || !faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
      return;
    }

    if (editMode && feedbackData) {
      setFeedbackType(feedbackData.type);
      setSemester(feedbackData.semester || "");
      setSubject(feedbackData.subject || "");
      setAcademicYear(feedbackData.academicYear || "");
      setAcademicTerm(feedbackData.academicTerm || "");
      setClassName(feedbackData.className || "");
      setDivision(feedbackData.division || "");
      setQuestions(feedbackData.questions || [{ question: "", type: "rating" }]);
    }
  }, [editMode, feedbackData, faculty.facultyId, navigate]);

  const addQuestion = () => {
    setCopyModeActive(false);
    setQuestions([...questions, { question: "", type: "rating" }]);
  };

  const updateQuestion = (index, field, value) => {
    const updated = [...questions];
    updated[index][field] = value;
    setQuestions(updated);
  };

  const removeQuestion = (index) => {
    setCopyModeActive(false);
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Picking a different creation method (Excel import) releases the
    // copy lock so Semester/Subject become editable again.
    setCopyModeActive(false);

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const workbook = XLSX.read(loadEvent.target.result, { type: "binary" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      // Read as raw arrays first so we can tell whether row 1 is a real
      // header or just the first question (a bare single-column list with
      // no header used to lose its first question to sheet_to_json
      // treating row 1 as the header row).
      const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
      const cleanedRawRows = rawRows.filter((row) => row.some((cell) => String(cell).trim() !== ""));

      if (!cleanedRawRows.length) {
        alert("The selected file has no rows to import.");
        event.target.value = "";
        return;
      }

      const firstRow = cleanedRawRows[0];
      const looksLikeHeader =
        firstRow.length > 0 &&
        firstRow.every((cell) => /^(question|co|outcome|statement|text|type|no\.?|#)/i.test(String(cell).trim()));

      let imported;
      if (looksLikeHeader) {
        const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        const headers = Object.keys(rows[0] || {});
        const questionHeader =
          headers.find((header) => /^(question|co|outcome|statement|text)/i.test(header.trim())) ||
          headers[0];

        imported = rows
          .map((row) => {
            const raw = row[questionHeader];
            const text = raw === undefined || raw === null ? "" : String(raw).trim();
            return text ? { question: text, type: "rating" } : null;
          })
          .filter(Boolean);
      } else {
        // No header row detected — treat every non-blank row's first
        // non-empty cell as a question, so nothing gets skipped.
        imported = cleanedRawRows
          .map((row) => {
            const cell = row.find((value) => String(value).trim() !== "");
            const text = cell === undefined ? "" : String(cell).trim();
            return text ? { question: text, type: "rating" } : null;
          })
          .filter(Boolean);
      }

      if (imported.length === 0) {
        alert("Couldn't find any question text in that file. Make sure it has a column with the question text (e.g. a header named \"Question\").");
        event.target.value = "";
        return;
      }

      setQuestions(imported);
      alert(`Imported ${imported.length} question${imported.length === 1 ? "" : "s"} from the file.`);
      event.target.value = "";
    };

    reader.readAsBinaryString(file);
  };

  // Pre-fill the question/CO list from an existing published form.
  // Only copies questions into local state — the new form stays independent.
  const handleCopyFromExisting = (formId) => {
    const source = copyableForms.find((f) => String(f.id || f._id) === String(formId));
    if (!source) {
      setCopyPickerOpen(false);
      return;
    }

    const copiedQuestions = (source.questions || [])
      .filter((item) => item.question && String(item.question).trim() !== "")
      .map((item) => ({ question: item.question, type: item.type || "rating" }));

    if (copiedQuestions.length === 0) {
      alert("The selected form has no COs to copy.");
      setCopyPickerOpen(false);
      return;
    }

    setQuestions(copiedQuestions);
    setCopyPickerOpen(false);

    // Reusing a previous year's form means the COs and their semester/subject
    // are already tied to that source form — lock them so the faculty only
    // adjusts Academic Year/Term (and Class/Batch for faculty feedback) for
    // the new cycle. Unlocked again on manual entry, Excel import, etc.
    setSemester(source.semester || "");
    setSubject(source.subject || "");
    setCopyModeActive(true);

    if (feedbackType === "indirect-attainment") {
      alert(
        `Copied ${copiedQuestions.length} CO(s) from "${source.subject}". Semester and Subject are now locked to the source form; Academic Year and Academic Term remain editable for the new cycle.`
      );
    } else {
      alert(
        `Copied ${copiedQuestions.length} question(s) from "${source.subject}". Semester and Subject are now locked to the source form; Academic Year, Term, Class, and Batch remain editable for the new cycle.`
      );
    }
  };

  // Opens the copy-from-existing picker and loads the faculty's previously
  // created forms of the currently selected type.
  const openCopyPicker = async () => {
    if (!faculty?.facultyId) return;

    setCopyPickerOpen(true);
    setCopyableForms([]);
    setCopyableFormsLoading(true);

    try {
      const response = await api.get(`/api/feedback/faculty/${faculty.facultyId}`, {
        params: { type: feedbackType }
      });
      setCopyableForms(response.data || []);
    } catch (error) {
      console.error("Error loading existing forms:", error);
      setCopyableForms([]);
    } finally {
      setCopyableFormsLoading(false);
    }
  };

  const submitFeedback = async (status) => {
    if (!faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
      return;
    }

    const isIndirect = feedbackType === "indirect-attainment";
    if (!semester || !subject || !academicYear || !academicTerm || (!isIndirect && (!className || !division))) {
      alert(isIndirect
        ? "Please fill all details including Academic Year and Term."
        : "Please fill all details including Academic Year, Class, and Batch.");
      return;
    }

    try {
      const payload = {
        facultyId: faculty.facultyId,
        type: feedbackType,
        semester,
        subject,
        academicYear,
        academicTerm,
        questions: questions.filter((item) => item.question.trim() !== ""),
        status
      };
      if (!isIndirect) {
        payload.className = className;
        payload.division = division;
      }

      if (editMode) {
        await api.put(`/api/feedback/update/${feedbackData._id}`, payload);
      } else {
        await api.post("/api/feedback/create", payload);
      }

      navigate(status === "draft" ? "/faculty/drafts" : "/faculty/home");
    } catch (error) {
      console.error("Error saving feedback:", error);
      const errMsg = error.response?.data?.error || error.response?.data?.message || error.message || "Unknown error";
      alert(`Error saving feedback: ${errMsg}`);
    }
  };

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>{editMode ? "Edit Feedback" : "Create Feedback"}</strong>
            <span>Build and publish feedback forms with stronger structure</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button onClick={() => navigate("/faculty/drafts")} className="faculty-secondary-btn">Open Drafts</button>
          <button onClick={() => navigate("/faculty/academic-years")} className="faculty-secondary-btn">Manage Years</button>
          <button onClick={() => navigate("/faculty/home")} className="faculty-action-btn">Back to Dashboard</button>
        </div>
      </header>

      <div className="faculty-page-body">
        <section className="faculty-hero">
          <div className="faculty-hero__primary">
            <span className="faculty-hero__eyebrow">{feedbackType === "indirect-attainment" ? "Attainment Form" : "Faculty Feedback Form"}</span>
            <h2>{editMode ? "Refine the existing feedback form." : "Publish a cleaner feedback cycle."}</h2>
            <p>
              Choose the academic context first, then shape the question set. Rating questions feed analytics
              automatically, while text questions keep descriptive responses available for review.
            </p>
            <div className="faculty-hero__meta">
              <span className="faculty-chip faculty-chip--teal">{faculty.facultyId || "Faculty"}</span>
              <span className="faculty-chip">{academicYear || "No academic year selected"}</span>
              <span className="faculty-chip">{semester || "Semester not selected"}</span>
              {feedbackType !== "indirect-attainment" && (
                <>
                  <span className="faculty-chip">{className || "Class not selected"}</span>
                  <span className="faculty-chip">{division || "Batch not selected"}</span>
                </>
              )}
            </div>
          </div>

          <aside className="faculty-hero__aside">
            <div className="faculty-mini-stat">
              <span>Question Count</span>
              <strong>{questions.length}</strong>
              <p>{feedbackType === "indirect-attainment" ? "Course outcomes" : "Feedback prompts"} currently in this form.</p>
            </div>
            <div className="faculty-mini-stat">
              <span>Mode</span>
              <strong>{editMode ? "Editing" : "New Form"}</strong>
              <p>Save to drafts if the question set is still in progress.</p>
            </div>
          </aside>
        </section>

        <section className="faculty-surface create-feedback-surface">
          <div className="faculty-section-head">
            <div>
              <h3>Academic Context</h3>
              <p>
                {feedbackType === "indirect-attainment"
                  ? "Set the academic year, term, semester, and subject before publishing."
                  : "Set the academic year, term, semester, class, and batch before publishing."}
              </p>
            </div>
          </div>

          <div className="faculty-field-grid">
            <div className="faculty-field">
              <label>Feedback Type</label>
              <select value={feedbackType} onChange={(event) => { setFeedbackType(event.target.value); setCopyModeActive(false); }}>
                <option value="indirect-attainment">Indirect Attainment</option>
                <option value="faculty">Faculty Feedback</option>
              </select>
            </div>

            {/* Academic Year (dynamic from DB) */}
            <div className="faculty-field">
              <label>Academic Year</label>
              <select
                value={academicYear}
                onChange={(event) => setAcademicYear(event.target.value)}
                disabled={academicYearsLoading}
              >
                <option value="">{academicYearsLoading ? "Loading..." : "Select Academic Year"}</option>
                {academicYears.map((yr) => (
                  <option key={yr.id} value={yr.year}>
                    {yr.year}{yr.is_current ? " (Current)" : ""}
                  </option>
                ))}
                <option value="__manage__" style={{ fontStyle: "italic", color: "#0f766e" }}>
                  + Add Academic Year...
                </option>
              </select>
              {academicYear === "__manage__" && (
                <small style={{ color: "#0f766e", cursor: "pointer" }} onClick={() => navigate("/faculty/academic-years")}>
                  Click here to open Academic Year Management →
                </small>
              )}
            </div>

            <div className="faculty-field">
              <label>Academic Term</label>
              <select value={academicTerm} onChange={(event) => setAcademicTerm(event.target.value)}>
                <option value="">Select Term</option>
                {academicTerms.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>

            <div className="faculty-field">
              <label>Semester</label>
              <select value={semester} disabled={copyModeActive} onChange={(event) => { setSemester(event.target.value); setSubject(""); setClassName(""); setDivision(""); }}>
                <option value="">Select Semester</option>
                {(academicTerm === "Odd"
                  ? ["Sem 1", "Sem 3", "Sem 5"]
                  : academicTerm === "Even"
                    ? ["Sem 2", "Sem 4", "Sem 6"]
                    : ["Sem 1", "Sem 2", "Sem 3", "Sem 4", "Sem 5", "Sem 6"]
                ).map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>

            {feedbackType !== "indirect-attainment" && (
              <>
                <div className="faculty-field">
                  <label>Class</label>
                  <select value={className} onChange={(event) => { setClassName(event.target.value); setDivision(""); }} disabled={!semester || classesLoading}>
                    <option value="">
                      {classesLoading
                        ? "Loading..."
                        : availableClasses.length === 0 && semester
                        ? "No classes found for this semester"
                        : "Select Class"}
                    </option>
                    {availableClasses.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </div>

                <div className="faculty-field">
                  <label>Batch</label>
                  <select value={division} onChange={(event) => setDivision(event.target.value)} disabled={!className || divisionsLoading}>
                    <option value="">
                      {divisionsLoading
                        ? "Loading..."
                        : availableDivisions.length === 0 && className
                        ? "No batches found for this class"
                        : "Select Batch"}
                    </option>
                    {availableDivisions.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </div>
              </>
            )}

            <div className="faculty-field">
              <label>Subject</label>
              <select value={subject} disabled={!semester || copyModeActive} onChange={(event) => setSubject(event.target.value)}>
                <option value="">Select Subject</option>
                {(semesterSubjects[semester] || []).map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
          </div>
        </section>

        <section className="faculty-surface">
          <div className="faculty-section-head create-feedback-questions-head">
            <div>
              <h3>{feedbackType === "indirect-attainment" ? "Course Outcomes / Questions" : "Question Builder"}</h3>
              <p>Keep questions concise so students can review and answer them quickly.</p>
            </div>
            <div className="create-feedback-import-actions">
              <button type="button" className="create-feedback-copy-source" onClick={openCopyPicker}>
                Copy from existing form
              </button>
              <label className="create-feedback-import">
                <span>Import from Excel</span>
                <input type="file" onChange={handleFileUpload} />
              </label>
            </div>
          </div>

          <div className="create-feedback-question-list">
            {questions.map((question, index) => (
              <div key={index} className="create-feedback-question-card">
                <div className="create-feedback-question-card__header">
                  <span className="create-feedback-question-number">{index + 1}</span>
                  <button type="button" className="create-feedback-remove" onClick={() => removeQuestion(index)}>Remove</button>
                </div>

                <div className="create-feedback-question-grid">
                  <div className="faculty-field">
                    <label>Question</label>
                    <input
                      value={question.question}
                      onChange={(event) => updateQuestion(index, "question", event.target.value)}
                      placeholder="Enter the question or CO statement"
                    />
                  </div>
                  <div className="faculty-field">
                    <label>Response Type</label>
                    <select value={question.type} onChange={(event) => updateQuestion(index, "type", event.target.value)}>
                      <option value="rating">Rating</option>
                      <option value="text">Text</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button className="create-feedback-add" onClick={addQuestion}>
            + Add another {feedbackType === "indirect-attainment" ? "CO" : "question"}
          </button>
        </section>

        <section className="create-feedback-action-row">
          <button className="faculty-action-btn" onClick={() => submitFeedback("published")}>Publish Feedback</button>
          <button className="faculty-secondary-btn" onClick={() => submitFeedback("draft")}>Save as Draft</button>
          <button className="faculty-ghost-btn" onClick={() => navigate("/faculty/home")}>Cancel</button>
        </section>

        {copyPickerOpen ? (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15, 23, 42, 0.55)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1000,
              padding: "20px"
            }}
          >
            <div
              style={{
                background: "#fff",
                borderRadius: "20px",
                padding: "24px",
                width: "100%",
                maxWidth: "460px",
                boxShadow: "0 20px 50px rgba(0,0,0,0.25)"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "16px" }}>
                <div>
                  <h3 style={{ margin: 0 }}>Copy from existing form</h3>
                  <p style={{ margin: "4px 0 0", color: "#64748b", fontSize: "0.85rem" }}>
                    Pick one of your previous {feedbackType === "indirect-attainment" ? "indirect attainment" : "faculty feedback"} forms to reuse its questions.
                  </p>
                </div>
                <button
                  type="button"
                  style={{ background: "transparent", border: "none", fontSize: "1.1rem", cursor: "pointer", color: "#64748b" }}
                  onClick={() => setCopyPickerOpen(false)}
                >
                  ✕
                </button>
              </div>

              {copyableFormsLoading ? (
                <p style={{ color: "#64748b", textAlign: "center", padding: "24px 0" }}>Loading your forms...</p>
              ) : copyableForms.length === 0 ? (
                <p style={{ color: "#64748b", textAlign: "center", padding: "24px 0" }}>No previous forms found for this feedback type.</p>
              ) : (
                <div style={{ display: "grid", gap: "10px", maxHeight: "340px", overflowY: "auto" }}>
                  {copyableForms.map((form) => (
                    <button
                      key={form.id || form._id}
                      type="button"
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-start",
                        gap: "4px",
                        textAlign: "left",
                        padding: "12px 14px",
                        borderRadius: "14px",
                        border: "1px solid rgba(15, 118, 110, 0.3)",
                        background: "#f0fdfa",
                        cursor: "pointer",
                        font: "inherit"
                      }}
                      onClick={() => handleCopyFromExisting(String(form.id || form._id))}
                    >
                      <strong style={{ color: "#0f766e" }}>{form.subject || "Untitled form"}</strong>
                      <span style={{ color: "#64748b", fontSize: "0.8rem" }}>
                        {form.academicYear || "No year"} · {form.semester || "No semester"} · {form.division || "All"}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default CreateFeedback;
