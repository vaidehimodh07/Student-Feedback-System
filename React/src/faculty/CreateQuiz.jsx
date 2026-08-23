import React, { useState } from "react";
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

const CreateQuiz = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
  const editMode = location.state?.editMode;
  const quizData = location.state?.quizData;

  const [title, setTitle] = useState(quizData?.title || "");
  const [semester, setSemester] = useState(quizData?.semester || "");
  const [subject, setSubject] = useState(quizData?.subject || "");
  const [academicYear, setAcademicYear] = useState(quizData?.academicYear || "");
  const [academicYears, setAcademicYears] = useState([]);
  const [questions, setQuestions] = useState(
    quizData?.questions || [{ question: "", options: ["", "", "", ""], correctAnswer: "" }]
  );

  const addQuestion = () => {
    setQuestions([...questions, { question: "", options: ["", "", "", ""], correctAnswer: "" }]);
  };

  const updateQuestion = (questionIndex, field, value) => {
    const next = [...questions];
    next[questionIndex][field] = value;
    setQuestions(next);
  };

  React.useEffect(() => {
    if (!faculty || !faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
    }
  }, [faculty.facultyId, navigate]);

  // Load academic years and pre-select the current active one, so a quiz is
  // always tagged with the year it was created for (it will only ever be
  // visible to students in that same academic year).
  React.useEffect(() => {
    api
      .get("/api/academic-years")
      .then((res) => {
        const years = res.data || [];
        setAcademicYears(years.map((y) => y.year));
        const current = years.find((y) => y.is_current);
        if (current && !academicYear) setAcademicYear(current.year);
      })
      .catch((err) => console.error("Failed to load academic years:", err));
  }, []);

  const updateOption = (questionIndex, optionIndex, value) => {
    const next = [...questions];
    next[questionIndex].options[optionIndex] = value;
    setQuestions(next);
  };

  const submitQuiz = async (status = "published") => {
    if (!faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
      return;
    }

    if (!title || !semester || !subject || !academicYear) {
      alert("Please fill all details, including the academic year.");
      return;
    }

    try {
      const payload = {
        facultyId: faculty.facultyId,
        title,
        semester,
        subject,
        academicYear,
        questions: questions.filter((item) => item.question.trim()),
        status
      };

      if (editMode) {
        await api.put(`/api/quiz/update/${quizData._id}`, payload);
      } else {
        await api.post("/api/quiz/create", payload);
      }

      navigate(status === "draft" ? "/faculty/drafts" : "/faculty/home");
    } catch (error) {
      console.error("Error saving quiz:", error);
      const errMsg = error.response?.data?.error || error.response?.data?.message || error.message || "Unknown error";
      alert(`Error saving quiz: ${errMsg}`);
    }
  };

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>{editMode ? "Edit Quiz" : "Create Quiz"}</strong>
            <span>Structure the quiz, set correct answers, and publish or draft it</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button onClick={() => navigate("/faculty/drafts")} className="faculty-secondary-btn">Drafts</button>
          <button onClick={() => navigate("/faculty/home")} className="faculty-action-btn">Back to Dashboard</button>
        </div>
      </header>

      <div className="faculty-page-body">
        <section className="faculty-hero">
          <div className="faculty-hero__primary">
            <span className="faculty-hero__eyebrow">Quiz Builder</span>
            <h2>{editMode ? "Refine the assessment before publishing." : "Create a quiz students can complete clearly."}</h2>
            <p>
              Set the academic context, write precise MCQs, and mark the correct answer per question so analytics
              and scoring stay consistent.
            </p>
            <div className="faculty-hero__meta">
              <span className="faculty-chip faculty-chip--teal">{title || "Untitled quiz"}</span>
              <span className="faculty-chip">{academicYear || "No academic year selected"}</span>
              <span className="faculty-chip">{semester || "Semester not selected"}</span>
              <span className="faculty-chip">{subject || "Subject not selected"}</span>
            </div>
          </div>

          <aside className="faculty-hero__aside">
            <div className="faculty-mini-stat">
              <span>Total Questions</span>
              <strong>{questions.length}</strong>
              <p>Each question accepts four answer options and one correct answer.</p>
            </div>
            <div className="faculty-mini-stat">
              <span>Mode</span>
              <strong>{editMode ? "Editing" : "New Quiz"}</strong>
              <p>Use drafts whenever you need to return later without publishing incomplete content.</p>
            </div>
          </aside>
        </section>

        <section className="faculty-surface create-feedback-surface">
          <div className="faculty-section-head">
            <div>
              <h3>Quiz Metadata</h3>
              <p>Define the title and target subject before entering the question bank.</p>
            </div>
          </div>

          <div className="faculty-field-grid">
            <div className="faculty-field">
              <label>Quiz Title</label>
              <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Unit 2 Assessment" />
            </div>
            <div className="faculty-field">
              <label>Academic Year</label>
              <select value={academicYear} onChange={(event) => setAcademicYear(event.target.value)}>
                <option value="">Select Academic Year</option>
                {academicYears.map((yr) => <option key={yr} value={yr}>{yr}</option>)}
              </select>
            </div>
            <div className="faculty-field">
              <label>Semester</label>
              <select value={semester} onChange={(event) => setSemester(event.target.value)}>
                <option value="">Select Semester</option>
                {Object.keys(semesterSubjects).map((item) => <option key={item} value={item}>{item}</option>)}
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
          <div className="faculty-section-head">
            <div>
              <h3>Question Builder</h3>
              <p>Keep wording direct and avoid ambiguous option labels.</p>
            </div>
          </div>

          <div className="create-feedback-question-list">
            {questions.map((question, index) => (
              <div key={index} className="create-feedback-question-card">
                <div className="create-feedback-question-card__header">
                  <span className="create-feedback-question-number">{index + 1}</span>
                  <button type="button" className="create-feedback-remove" onClick={() => setQuestions(questions.filter((_, itemIndex) => itemIndex !== index))}>
                    Remove
                  </button>
                </div>

                <div className="faculty-field">
                  <label>Question</label>
                  <input
                    value={question.question}
                    onChange={(event) => updateQuestion(index, "question", event.target.value)}
                    placeholder="Enter question text"
                  />
                </div>

                <div className="create-quiz-option-grid">
                  {question.options.map((option, optionIndex) => (
                    <div key={optionIndex} className="faculty-field">
                      <label>{`Option ${optionIndex + 1}`}</label>
                      <input
                        value={option}
                        onChange={(event) => updateOption(index, optionIndex, event.target.value)}
                        placeholder={`Option ${optionIndex + 1}`}
                      />
                    </div>
                  ))}
                </div>

                <div className="faculty-field create-quiz-answer-field">
                  <label>Correct Answer</label>
                  <select value={question.correctAnswer} onChange={(event) => updateQuestion(index, "correctAnswer", event.target.value)}>
                    <option value="">Select Option</option>
                    {question.options.filter((item) => item.trim()).map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </div>
              </div>
            ))}
          </div>

          <button onClick={addQuestion} className="create-feedback-add">+ Add next question</button>
        </section>

        <section className="create-feedback-action-row">
          <button onClick={() => submitQuiz("published")} className="faculty-action-btn">Publish Quiz</button>
          <button onClick={() => submitQuiz("draft")} className="faculty-secondary-btn">Save as Draft</button>
          <button onClick={() => navigate("/faculty/home")} className="faculty-ghost-btn">Cancel</button>
        </section>
      </div>
    </div>
  );
};

export default CreateQuiz;
