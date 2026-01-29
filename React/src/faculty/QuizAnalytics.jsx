import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./ViewFeedback.css"; // Reuse report listing styles
import "../components/CommonNavbar.css";

const QuizAnalytics = () => {
    const navigate = useNavigate();
    const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
    const [quizzes, setQuizzes] = useState([]);
    const [selectedQuiz, setSelectedQuiz] = useState("");
    const [results, setResults] = useState(null);

    useEffect(() => {
        const fetchQuizzes = async () => {
            try {
                const res = await axios.get(`http://localhost:5000/api/quiz/faculty/${faculty.facultyId}`);
                setQuizzes(res.data);
            } catch (e) { console.error(e); }
        };
        fetchQuizzes();
    }, [faculty.facultyId]);

    useEffect(() => {
        if (!selectedQuiz) return;
        const fetchResults = async () => {
            try {
                const res = await axios.get(`http://localhost:5000/api/quiz/results/${selectedQuiz}`);
                setResults(res.data);
            } catch (e) { console.error(e); }
        };
        fetchResults();
    }, [selectedQuiz]);

    return (
        <div className="faculty-internal-wrapper">
            <div className="common-navbar">
                <div className="nav-left">
                    <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} style={{ cursor: 'pointer' }} />
                </div>
                <div className="nav-center">
                    <h3>Quiz Performance Analytics</h3>
                </div>
                <div className="nav-right">
                    <button onClick={() => navigate("/faculty/home")} className="logout-btn">Back</button>
                </div>
            </div>

            <div className="view-feedback-container">
                <div className="filter-section-row">
                    <div className="filter-item">
                        <label>Select Quiz Assessment</label>
                        <select value={selectedQuiz} onChange={e => setSelectedQuiz(e.target.value)}>
                            <option value="">Select Quiz</option>
                            {quizzes.map(q => <option key={q._id} value={q._id}>{q.title} ({q.subject})</option>)}
                        </select>
                    </div>
                </div>

                {results ? (
                    <div className="report-card">
                        <div className="report-card-header">
                            <h3>{results.quizTitle}</h3>
                            <span className="responses-badge">{results.analytics.length} Students Appeared</span>
                        </div>
                        <div className="report-meta-info">
                            <span>Subject: {results.subject}</span>
                            <span>Full Marks: {results.totalQuestions}</span>
                            <span>Class Average: <strong>{Math.round(results.classAverage * 10) / 10} / {results.totalQuestions}</strong></span>
                        </div>

                        <div className="status-results-area" style={{ marginTop: '20px', boxShadow: 'none' }}>
                            <table className="academic-status-table">
                                <thead>
                                    <tr>
                                        <th>Enrollment No.</th>
                                        <th>Student Name</th>
                                        <th>Score Obtained</th>
                                        <th>Accuracy</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {results.analytics.map(r => (
                                        <tr key={r.enrollment}>
                                            <td><strong>{r.enrollment}</strong></td>
                                            <td>{r.name}</td>
                                            <td>{r.score} / {r.total}</td>
                                            <td>
                                                <div className="bar-wrapper" style={{ maxWidth: '150px' }}>
                                                    <div style={{ width: `${(r.score / r.total) * 100}%`, background: '#0f766e' }} className="score-bar"></div>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : (
                    <div className="empty-state">Select an assessment from the dropdown to view detailed student scores.</div>
                )}
            </div>
        </div>
    );
};

export default QuizAnalytics;
