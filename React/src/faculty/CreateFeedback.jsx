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
  const [admissionYear, setAdmissionYear] = useState("");
  const [academicTerm, setAcademicTerm] = useState("");
  const [division, setDivision] = useState("");
  const [questions, setQuestions] = useState([{ question: "", type: "rating" }]);
  const [availableDivisions, setAvailableDivisions] = useState([]);
  const [divisionsLoading, setDivisionsLoading] = useState(false);

  const admissionYears = ["2023-24", "2024-25", "2025-26", "2026-27"];
  const academicTerms = ["Odd", "Even"];

  // Fetch the real classNames for the selected semester from the students
  // table instead of relying on a hardcoded IT61/IT62/IT63-style list that
  // never matched what was actually uploaded for students.
  useEffect(() => {
    if (!semester) {
      setAvailableDivisions([]);
      return;
    }

    let cancelled = false;
    setDivisionsLoading(true);

    api
      .get("/api/students/classes", { params: { semester } })
      .then((response) => {
        if (!cancelled) setAvailableDivisions(response.data || []);
      })
      .catch((error) => {
        console.error("Error fetching divisions for semester:", error);
        if (!cancelled) setAvailableDivisions([]);
      })
      .finally(() => {
        if (!cancelled) setDivisionsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [semester]);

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
      setAdmissionYear(feedbackData.admissionYear || "");
      setAcademicTerm(feedbackData.academicTerm || "");
      setDivision(feedbackData.division || "");
      setQuestions(feedbackData.questions || [{ question: "", type: "rating" }]);
    }
  }, [editMode, feedbackData, faculty.facultyId, navigate]);

  const addQuestion = () => setQuestions([...questions, { question: "", type: "rating" }]);

  const updateQuestion = (index, field, value) => {
    const updated = [...questions];
    updated[index][field] = value;
    setQuestions(updated);
  };

  const removeQuestion = (index) => setQuestions(questions.filter((_, i) => i !== index));

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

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

  const submitFeedback = async (status) => {
    if (!faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
      return;
    }

    if (!semester || !subject || !admissionYear || !academicTerm || !division) {
      alert("Please fill all details.");
      return;
    }

    try {
      const payload = {
        facultyId: faculty.facultyId,
        type: feedbackType,
        semester,
        subject,
        admissionYear,
        academicTerm,
        division,
        questions: questions.filter((item) => item.question.trim() !== ""),
        status
      };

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
              <span className="faculty-chip">{semester || "Semester not selected"}</span>
              <span className="faculty-chip">{division || "Division not selected"}</span>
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
              <p>Set the target batch, term, semester, and division before publishing.</p>
            </div>
          </div>

          <div className="faculty-field-grid">
            <div className="faculty-field">
              <label>Feedback Type</label>
              <select value={feedbackType} onChange={(event) => setFeedbackType(event.target.value)}>
                <option value="indirect-attainment">Indirect Attainment</option>
                <option value="faculty">Faculty Feedback</option>
              </select>
            </div>

            <div className="faculty-field">
              <label>Admission Year</label>
              <select value={admissionYear} onChange={(event) => setAdmissionYear(event.target.value)}>
                <option value="">Select Year</option>
                {admissionYears.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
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
              <select value={semester} onChange={(event) => { setSemester(event.target.value); setSubject(""); setDivision(""); }}>
                <option value="">Select Semester</option>
                {(academicTerm === "Odd"
                  ? ["Sem 1", "Sem 3", "Sem 5"]
                  : academicTerm === "Even"
                    ? ["Sem 2", "Sem 4", "Sem 6"]
                    : ["Sem 1", "Sem 2", "Sem 3", "Sem 4", "Sem 5", "Sem 6"]
                ).map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>

            <div className="faculty-field">
              <label>Division</label>
              <select value={division} onChange={(event) => setDivision(event.target.value)} disabled={!semester || divisionsLoading}>
                <option value="">
                  {divisionsLoading
                    ? "Loading..."
                    : availableDivisions.length === 0 && semester
                    ? "No divisions found for this semester"
                    : "Select Division"}
                </option>
                {availableDivisions.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>

            <div className="faculty-field">
              <label>Subject</label>
              <select value={subject} onChange={(event) => setSubject(event.target.value)} disabled={!semester}>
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
            {feedbackType === "indirect-attainment" ? (
              <label className="create-feedback-import">
                <span>Import from Excel</span>
                <input type="file" onChange={handleFileUpload} />
              </label>
            ) : null}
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
      </div>
    </div>
  );
};

export default CreateFeedback;
