import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import { SkeletonCard } from "../components/Skeleton";
import { withMinimumDelay } from "../utils/withMinimumDelay";
import "./GiveFeedback.css";

const StudentQuiz = () => {
  const navigate = useNavigate();
  const student = JSON.parse(localStorage.getItem("student") || "null");
  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const fetchAttempted = useRef(false);

  useEffect(() => {
    if (!student) {
      navigate("/student-login");
      return;
    }

    if (fetchAttempted.current) return;
    fetchAttempted.current = true;

    const fetchQuizzes = async () => {
      try {
        setLoading(true);
        const semester = student.semester?.includes("Sem") ? student.semester : `Sem ${student.semester}`;
        const response = await withMinimumDelay(
          api.get(`/api/quiz?semester=${semester}&studentId=${student._id}`)
        );
        setQuizzes(response.data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchQuizzes();
  }, [navigate, student]);

  if (!student) return null;

  const startQuiz = (quiz) => {
    setSelectedQuiz(quiz);
    if (quiz.submission) {
      const previousAnswers = {};
      quiz.submission.answers.forEach((answer, index) => {
        previousAnswers[index] = answer;
      });
      setAnswers(previousAnswers);
      return;
    }
    setAnswers({});
  };

  const submitQuiz = async () => {
    if (selectedQuiz?.submission) {
      return;
    }

    if (Object.keys(answers).length !== selectedQuiz.questions.length) {
      alert("Please answer all questions.");
      return;
    }

    try {
      const payloadAnswers = selectedQuiz.questions.map((_, index) => answers[index]);
      const response = await api.post("/api/quiz/submit", {
        quizId: selectedQuiz._id,
        studentId: student._id,
        answers: payloadAnswers
      });

      const updatedQuiz = {
        ...selectedQuiz,
        submission: {
          answers: payloadAnswers,
          score: response.data.score,
          total: response.data.total
        }
      };

      setQuizzes((current) => current.map((item) => (item._id === updatedQuiz._id ? updatedQuiz : item)));
      setSelectedQuiz(updatedQuiz);
      alert("Quiz submitted successfully.");
    } catch (error) {
      alert(error.response?.data?.error || "Error submitting quiz");
    }
  };

  if (!selectedQuiz) {
    return (
      <div className="feedback-shell">
        <div className="feedback-panel">
          <div className="feedback-headline">
            <p className="feedback-kicker">Quiz workspace</p>
            <h1>Available quizzes</h1>
            <p>Completed quizzes stay available as answer previews with your submitted score.</p>
          </div>

          <div className="feedback-list">
            {loading ? (
              <>
                <SkeletonCard lines={2} />
                <SkeletonCard lines={2} />
                <SkeletonCard lines={2} />
              </>
            ) : quizzes.length === 0 ? (
              <div className="feedback-empty-card">No active quizzes for your semester.</div>
            ) : (
              quizzes.map((quiz) => (
                <button key={quiz._id} className="feedback-list-card" onClick={() => startQuiz(quiz)}>
                  <div>
                    <strong>{quiz.title}</strong>
                    <p>{quiz.subject} • {quiz.questions.length} questions</p>
                  </div>
                  <span className={`feedback-status-chip ${quiz.submission ? "feedback-status-chip--done" : "feedback-status-chip--pending"}`}>
                    {quiz.submission ? `Completed${quiz.submission.score !== undefined ? ` • ${quiz.submission.score}/${quiz.submission.total}` : ""}` : "Pending"}
                  </span>
                </button>
              ))
            )}
          </div>

          <button className="feedback-ghost-btn" onClick={() => navigate("/student/home")}>
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="feedback-shell">
      <div className="feedback-panel feedback-panel--form">
        <div className="feedback-headline">
          <div className="feedback-form-topline">
            <div>
              <p className="feedback-kicker">Assessment</p>
              <h1>{selectedQuiz.title}</h1>
            </div>
            <span className={`feedback-status-chip ${selectedQuiz.submission ? "feedback-status-chip--done" : "feedback-status-chip--pending"}`}>
              {selectedQuiz.submission ? `Completed • ${selectedQuiz.submission.score}/${selectedQuiz.submission.total}` : "Pending"}
            </span>
          </div>
          <p>
            {selectedQuiz.submission
              ? "You already submitted this quiz. Your chosen options are shown below."
              : "Answer every question before submitting."}
          </p>
        </div>

        <div className="feedback-question-list">
          {selectedQuiz.questions.map((question, index) => (
            <section key={`${selectedQuiz._id}-${index}`} className="feedback-question-card">
              <div className="feedback-question-title">
                <span>{index + 1}</span>
                <div>
                  <strong>{question.question}</strong>
                  <small>Select one option</small>
                </div>
              </div>
              <div className="feedback-rating-row feedback-rating-row--stacked">
                {question.options.map((option) => {
                  const selected = answers[index] === option;
                  return (
                    <label
                      key={option}
                      className={`feedback-option-pill ${selected ? "feedback-option-pill--active" : ""} ${selectedQuiz.submission ? "feedback-option-pill--locked" : ""}`}
                    >
                      <input
                        type="radio"
                        name={`quiz-${index}`}
                        checked={selected}
                        disabled={Boolean(selectedQuiz.submission)}
                        onChange={() => {
                          if (selectedQuiz.submission) return;
                          setAnswers((current) => ({ ...current, [index]: option }));
                        }}
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="feedback-inline-actions">
          {!selectedQuiz.submission ? (
            <button className="feedback-submit-btn" onClick={submitQuiz}>
              Submit Quiz
            </button>
          ) : null}
          <button className="feedback-ghost-btn" onClick={() => setSelectedQuiz(null)}>
            Back to Quiz List
          </button>
        </div>
      </div>
    </div>
  );
};

export default StudentQuiz;
