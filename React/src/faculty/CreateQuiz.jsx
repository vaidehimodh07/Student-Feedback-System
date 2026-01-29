import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./CreateFeedback.css"; // Reuse card/form styles for simplicity
import "../components/CommonNavbar.css";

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
    const [questions, setQuestions] = useState(quizData?.questions || [{ question: "", options: ["", "", "", ""], correctAnswer: "" }]);

    const addQuestion = () => setQuestions([...questions, { question: "", options: ["", "", "", ""], correctAnswer: "" }]);
    const updateQuestion = (i, f, v) => { const n = [...questions]; n[i][f] = v; setQuestions(n); };
    const updateOption = (qi, oi, v) => { const n = [...questions]; n[qi].options[oi] = v; setQuestions(n); };

    const submitQuiz = async (status = "published") => {
        if (!title || !semester || !subject) return alert("Please fill all details.");
        try {
            const payload = { facultyId: faculty.facultyId, title, semester, subject, questions: questions.filter(q => q.question.trim()), status };
            if (editMode) await axios.put(`http://localhost:5000/api/quiz/update/${quizData._id}`, payload);
            else await axios.post("http://localhost:5000/api/quiz/create", payload);
            navigate("/faculty/home");
        } catch (e) { alert("Error saving quiz"); }
    };

    return (
        <div className="faculty-internal-wrapper">
            <div className="common-navbar">
                <div className="nav-left">
                    <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} style={{ cursor: 'pointer' }} />
                </div>
                <div className="nav-center">
                    <h3>{editMode ? "Edit Assessment Quiz" : "Create New Quiz"}</h3>
                </div>
                <div className="nav-right">
                    <button onClick={() => navigate("/faculty/home")} className="logout-btn">Back</button>
                </div>
            </div>

            <div className="create-feedback-container">
                <div className="create-feedback-card">
                    <div className="form-grid">
                        <div className="form-group">
                            <label>Quiz Title</label>
                            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Mid-Term MCQ" />
                        </div>
                        <div className="form-group">
                            <label>Semester</label>
                            <select value={semester} onChange={e => setSemester(e.target.value)}>
                                <option value="">Select Semester</option>
                                {Object.keys(semesterSubjects).map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Subject</label>
                            <select value={subject} onChange={e => setSubject(e.target.value)} disabled={!semester}>
                                <option value="">Select Subject</option>
                                {(semesterSubjects[semester] || []).map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                    </div>

                    <div className="questions-section">
                        <h3>Assessment Questions</h3>
                        {questions.map((q, i) => (
                            <div key={i} className="quiz-q-box" style={{ border: "1px solid #e5e7eb", padding: "20px", marginBottom: "20px", borderRadius: "8px", background: "#f9fafb" }}>
                                <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                                    <span style={{ fontWeight: 'bold', color: '#0f766e' }}>{i + 1}.</span>
                                    <input value={q.question} onChange={e => updateQuestion(i, "question", e.target.value)} placeholder="Enter question text..." style={{ width: "100%", padding: '8px', border: '1px solid #d1d5db', borderRadius: '4px' }} />
                                </div>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginLeft: '25px' }}>
                                    {q.options.map((opt, oi) => (
                                        <input key={oi} value={opt} onChange={e => updateOption(i, oi, e.target.value)} placeholder={`Option ${oi + 1}`} style={{ padding: '8px', border: '1px solid #d1d5db', borderRadius: '4px' }} />
                                    ))}
                                </div>
                                <div style={{ marginTop: '15px', marginLeft: '25px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <label style={{ fontSize: '13px', fontWeight: '600' }}>Correct Answer:</label>
                                    <select value={q.correctAnswer} onChange={e => updateQuestion(i, "correctAnswer", e.target.value)} style={{ padding: '6px', border: '1px solid #d1d5db', borderRadius: '4px' }}>
                                        <option value="">Select Option</option>
                                        {q.options.filter(o => o.trim()).map(o => <option key={o} value={o}>{o}</option>)}
                                    </select>
                                </div>
                            </div>
                        ))}
                        <button onClick={addQuestion} className="add-btn">+ Add Next Question</button>
                    </div>

                    <div className="form-actions">
                        <button onClick={() => submitQuiz("published")} className="save-btn">Publish Quiz</button>
                        <button onClick={() => navigate("/faculty/home")} className="cancel-btn">Cancel</button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CreateQuiz;
