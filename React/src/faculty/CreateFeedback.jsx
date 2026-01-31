import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./CreateFeedback.css";
import "../components/CommonNavbar.css";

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
  const [className, setClassName] = useState("");

  const admissionYears = ["2023-24", "2024-25", "2025-26", "2026-27"];
  const academicTerms = ["Odd", "Even"];

  const [questions, setQuestions] = useState([{ question: "", type: "rating" }]);

  useEffect(() => {
    if (editMode && feedbackData) {
      setFeedbackType(feedbackData.type);
      setSemester(feedbackData.semester || "");
      setSubject(feedbackData.subject || "");
      setAdmissionYear(feedbackData.admissionYear || "");
      setAcademicTerm(feedbackData.academicTerm || "");
      setClassName(feedbackData.division || "");
      setQuestions(feedbackData.questions || [{ question: "", type: "rating" }]);
    }
  }, [editMode, feedbackData]);

  // Generate class options based on semester (e.g. Sem 6 -> 61, 62, 63)
  const getClassOptions = () => {
    if (!semester) return [];
    const semNum = semester.replace("Sem ", "");
    return [`${semNum}1`, `${semNum}2`, `${semNum}3`];
  };

  const addQuestion = () => setQuestions([...questions, { question: "", type: "rating" }]);

  const updateQuestion = (index, field, value) => {
    const updated = [...questions];
    updated[index][field] = value;
    setQuestions(updated);
  };

  const removeQuestion = (index) => setQuestions(questions.filter((_, i) => i !== index));

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target.result;
      const wb = XLSX.read(bstr, { type: "binary" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
      // Filter out empty rows and header rows (like "Course Outcomes" or just "CO")
      let newQs = data
        .map(row => (row[0] && typeof row[0] === 'string' ? { question: row[0].trim(), type: "rating" } : null))
        .filter(q => {
          if (!q) return false;
          const qText = q.question.toLowerCase();
          // Only filter out header-type rows, not actual CO questions
          if (qText === 'co' || qText === 'cos' || qText === 'course outcomes' || qText === 'course outcome') return false;
          if (qText.length < 5) return false; // Too short to be a real question
          return true;
        });
      if (newQs.length > 0) {
        setQuestions(newQs);
        alert(`Successfully imported ${newQs.length} questions from Excel file.`);
      } else {
        alert("No valid questions found in the Excel file. Please ensure the Excel file has questions in the first column.");
      }
    };
    reader.readAsBinaryString(file);
    // Clear the input so the same file can be re-uploaded if needed
    e.target.value = '';
  };

  const submitFeedback = async (status) => {
    if (!semester || !subject || !admissionYear || !academicTerm || !className) {
      return alert("Please fill all details.");
    }
    try {
      const payload = {
        facultyId: faculty.facultyId,
        type: feedbackType,
        semester, subject, admissionYear, academicTerm,
        division: className, // Mapping className to division field for DB compatibility
        questions: questions.filter(q => q.question.trim() !== ""),
        status
      };
      if (editMode) await axios.put(`http://localhost:5000/api/feedback/update/${feedbackData._id}`, payload);
      else await axios.post("http://localhost:5000/api/feedback/create", payload);
      navigate("/faculty/home");
    } catch (err) { alert("Error saving feedback"); }
  };

  return (
    <div className="faculty-internal-wrapper">
      <div className="common-navbar">
        <div className="nav-left">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} style={{ cursor: 'pointer' }} />
        </div>
        <div className="nav-center">
          <h3>{editMode ? "Edit Feedback" : "Create Feedback"}</h3>
        </div>
        <div className="nav-right">
          <button onClick={() => navigate("/faculty/home")} className="logout-btn">Back</button>
        </div>
      </div>

      <div className="create-feedback-container">
        <div className="create-feedback-card">
          <div className="form-grid">
            <div className="form-group">
              <label>Feedback Type</label>
              <select value={feedbackType} onChange={(e) => setFeedbackType(e.target.value)}>
                <option value="indirect-attainment">Indirect Attainment</option>
                <option value="faculty">Faculty Feedback</option>
              </select>
            </div>
            <div className="form-group">
              <label>Admission Year</label>
              <select value={admissionYear} onChange={(e) => setAdmissionYear(e.target.value)}>
                <option value="">Select Year</option>
                {admissionYears.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Academic Term</label>
              <select value={academicTerm} onChange={(e) => setAcademicTerm(e.target.value)}>
                <option value="">Select Term</option>
                {academicTerms.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Semester</label>
              <select value={semester} onChange={(e) => { setSemester(e.target.value); setSubject(""); setClassName(""); }}>
                <option value="">Select Semester</option>
                {(academicTerm === "Odd" ? ["Sem 1", "Sem 3", "Sem 5"] : (academicTerm === "Even" ? ["Sem 2", "Sem 4", "Sem 6"] : ["Sem 1", "Sem 2", "Sem 3", "Sem 4", "Sem 5", "Sem 6"])).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Class</label>
              <select value={className} onChange={(e) => setClassName(e.target.value)} disabled={!semester}>
                <option value="">Select Class</option>
                {getClassOptions().map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Subject</label>
              <select value={subject} onChange={(e) => setSubject(e.target.value)} disabled={!semester}>
                <option value="">Select Subject</option>
                {(semesterSubjects[semester] || []).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="questions-section">
            <div className="section-header">
              <h3>{feedbackType === "indirect-attainment" ? "Course Outcomes (COs)" : "Assessment Questions"}</h3>
              {feedbackType === "indirect-attainment" && (
                <div className="import-box">
                  <label>Import COs (Excel):</label>
                  <input type="file" onChange={handleFileUpload} />
                </div>
              )}
            </div>

            <div className="questions-list">
              {questions.map((q, i) => (
                <div key={i} className="question-row">
                  <span className="q-num">{i + 1}.</span>
                  <input value={q.question} onChange={(e) => updateQuestion(i, "question", e.target.value)} placeholder="Enter question/CO text..." />
                  <select value={q.type} onChange={(e) => updateQuestion(i, "type", e.target.value)}>
                    <option value="rating">Rating</option>
                    <option value="text">Text</option>
                  </select>
                  <button onClick={() => removeQuestion(i)} className="remove-btn">✖</button>
                </div>
              ))}
            </div>
            <button className="add-btn" onClick={addQuestion}>+ Add New {feedbackType === "indirect-attainment" ? "CO" : "Question"}</button>
          </div>

          <div className="form-actions">
            <button className="save-btn" onClick={() => submitFeedback("published")}>Publish Feedback</button>
            <button className="draft-btn" onClick={() => submitFeedback("draft")}>Save as Draft</button>
            <button className="cancel-btn" onClick={() => navigate("/faculty/home")}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateFeedback;
