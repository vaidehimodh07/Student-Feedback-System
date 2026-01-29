import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "./GiveFeedback.css"; // Reusing detailed CSS

const StudentQuiz = () => {
    const navigate = useNavigate();
    const student = JSON.parse(localStorage.getItem("student"));

    const [quizzes, setQuizzes] = useState([]);
    const [selectedQuiz, setSelectedQuiz] = useState(null);
    const [answers, setAnswers] = useState({}); // { [questionIndex]: "Option" }
    const [score, setScore] = useState(null);

    useEffect(() => {
        const fetchQuizzes = async () => {
            try {
                const res = await axios.get(`http://localhost:5000/api/quiz?semester=Sem ${student.semester}`);
                setQuizzes(res.data);
            } catch (err) {
                console.error(err);
            }
        };
        fetchQuizzes();
    }, [student.semester]);

    const startQuiz = (quiz) => {
        setSelectedQuiz(quiz);
        setAnswers({});
        setScore(null);
    };

    const handleAnswer = (qIndex, option) => {
        setAnswers({ ...answers, [qIndex]: option });
    };

    const submitQuiz = async () => {
        // Validate all answered
        if (Object.keys(answers).length !== selectedQuiz.questions.length) {
            alert("Please answer all questions");
            return;
        }

        console.log("Submitting Quiz Payload:", {
            quizId: selectedQuiz._id,
            studentId: student._id,
            answers
        });

        try {
            const res = await axios.post("http://localhost:5000/api/quiz/submit", {
                quizId: selectedQuiz._id,
                studentId: student._id,
                answers
            });
            setScore(res.data);
        } catch (err) {
            console.error("Quiz Submit Error:", err);
            const msg = err.response?.data?.error || "Error submitting quiz";
            alert(msg); // Keep alert for immediate feedback
        }
    };

    if (score) {
        return (
            <div className="feedback-container">
                <div className="feedback-card" style={{ textAlign: "center" }}>
                    <h2>Quiz Results</h2>
                    <h3>{score.score} / {score.total}</h3>
                    <p>{score.score / score.total > 0.4 ? "🎉 Passed!" : "❌ Failed"}</p>
                    <button className="back-dashboard-btn" onClick={() => { setSelectedQuiz(null); setScore(null); }}>
                        Back to Quiz List
                    </button>
                </div>
            </div>
        );
    }

    if (selectedQuiz) {
        return (
            <div className="feedback-container">
                <div className="feedback-card">
                    <h2>{selectedQuiz.title} ({selectedQuiz.subject})</h2>

                    {selectedQuiz.questions.map((q, index) => (
                        <div key={index} className="feedback-question">
                            <p><strong>Q{index + 1}:</strong> {q.question}</p>
                            <div className="options-grid" style={{ display: "grid", gap: "10px" }}>
                                {q.options.map((opt, oIndex) => (
                                    <label key={oIndex} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px", background: answers[index] === opt ? "#e0f7fa" : "#f5f5f5", borderRadius: "5px", cursor: "pointer" }}>
                                        <input
                                            type="radio"
                                            name={`q-${index}`}
                                            checked={answers[index] === opt}
                                            onChange={() => handleAnswer(index, opt)}
                                        />
                                        {opt}
                                    </label>
                                ))}
                            </div>
                        </div>
                    ))}

                    <button className="submit-btn" onClick={submitQuiz}>Submit Quiz</button>
                    <button className="back-dashboard-btn" onClick={() => setSelectedQuiz(null)}>Cancel</button>
                </div>
            </div>
        );
    }

    return (
        <div className="feedback-container">
            <div className="feedback-card">
                <h2>Available Quizzes</h2>
                {quizzes.length === 0 ? (
                    <p>No active quizzes for your semester.</p>
                ) : (
                    quizzes.map((quiz) => (
                        <button key={quiz._id} className="select-btn" onClick={() => startQuiz(quiz)}>
                            {quiz.title} - {quiz.subject}
                        </button>
                    ))
                )}
                <button className="back-dashboard-btn" onClick={() => navigate("/student/home")}>Dashboard</button>
            </div>
        </div>
    );
};

export default StudentQuiz;
