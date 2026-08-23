import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import { SkeletonCard } from "../components/Skeleton";
import { withMinimumDelay } from "../utils/withMinimumDelay";
import "./GiveFeedback.css";

const ratingLabels = {
  1: "Low",
  2: "Moderate",
  3: "High"
};

const GiveFeedback = () => {
  const student = JSON.parse(localStorage.getItem("student") || "null");
  const navigate = useNavigate();
  const [feedbackType, setFeedbackType] = useState("");
  const [feedbacks, setFeedbacks] = useState([]);
  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const fetchAttempted = useRef(false);

  useEffect(() => {
    if (!student) {
      navigate("/student-login");
      return;
    }

    if (fetchAttempted.current) return;
    fetchAttempted.current = true;

    const fetchFeedbacks = async () => {
      try {
        setLoading(true);

        const semSource = student.className || student.semester;
        const semNum = semSource?.match(/\d/)?.[0] || student.semester;
        const className = student.className || student.semester;
        const params = new URLSearchParams({
          semester: semNum,
          className,
          studentId: student._id
        });
        if (student.division) params.set("division", student.division);

        const response = await withMinimumDelay(
          api.get(`/api/feedback?${params.toString()}`)
        );
        setFeedbacks(response.data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchFeedbacks();
  }, [navigate, student]);

  if (!student) return null;

  const filteredFeedbacks = feedbacks.filter((item) => item.type === feedbackType);

  const startFeedback = (feedback) => {
    setSelectedFeedback(feedback);
    setAnswers(feedback.submission?.answers || new Array(feedback.questions.length).fill(""));
  };

  const submitFeedback = async () => {
    if (selectedFeedback?.submission) {
      return;
    }

    if (answers.some((answer) => answer === "" || answer === null)) {
      alert("Please answer all questions before submitting.");
      return;
    }

    try {
      await api.post("/api/feedback/submit", {
        studentId: student._id,
        feedbackId: selectedFeedback._id,
        answers
      });

      const updatedFeedback = {
        ...selectedFeedback,
        submission: { answers }
      };

      setFeedbacks((current) =>
        current.map((item) => (item._id === updatedFeedback._id ? updatedFeedback : item))
      );
      setSelectedFeedback(updatedFeedback);
      alert("Feedback submitted successfully.");
    } catch (error) {
      alert(error.response?.data?.message || "Error submitting feedback");
    }
  };

  const renderAnswerPreview = (question, answer, index) => {
    if (question.type === "rating") {
      return (
        <div className="feedback-rating-row">
          {[1, 2, 3].map((value) => (
            <label
              key={value}
              className={`feedback-rating-pill ${answer === value ? "feedback-rating-pill--active" : ""} ${selectedFeedback?.submission ? "feedback-rating-pill--locked" : ""}`}
            >
              <input
                type="radio"
                name={`question-${index}`}
                checked={answer === value}
                disabled={Boolean(selectedFeedback?.submission)}
                onChange={() => {
                  if (selectedFeedback?.submission) return;
                  const nextAnswers = [...answers];
                  nextAnswers[index] = value;
                  setAnswers(nextAnswers);
                }}
              />
              <span>{value}</span>
              <small>{ratingLabels[value]}</small>
            </label>
          ))}
        </div>
      );
    }

    return (
      <textarea
        className="feedback-textarea"
        rows={4}
        value={answer || ""}
        disabled={Boolean(selectedFeedback?.submission)}
        onChange={(event) => {
          if (selectedFeedback?.submission) return;
          const nextAnswers = [...answers];
          nextAnswers[index] = event.target.value;
          setAnswers(nextAnswers);
        }}
        placeholder="Write your response"
      />
    );
  };

  if (!feedbackType) {
    return (
      <div className="feedback-shell">
        <div className="feedback-panel">
          <div className="feedback-headline">
            <p className="feedback-kicker">Student workflow</p>
            <h1>Choose a feedback lane</h1>
            <p>Completed forms stay visible as previews, pending ones stay editable until you submit.</p>
          </div>

          <div className="feedback-option-grid">
            <button className="feedback-option-card" onClick={() => setFeedbackType("indirect-attainment")}>
              <span>📊</span>
              <strong>Indirect Attainment</strong>
              <p>Rate course outcomes subject by subject.</p>
            </button>
            <button className="feedback-option-card" onClick={() => setFeedbackType("faculty")}>
              <span>👨‍🏫</span>
              <strong>Faculty Feedback</strong>
              <p>Review teaching quality and classroom support.</p>
            </button>
          </div>

          <button className="feedback-ghost-btn" onClick={() => navigate("/student/home")}>
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (!selectedFeedback) {
    return (
      <div className="feedback-shell">
        <div className="feedback-panel">
          <div className="feedback-headline">
            <p className="feedback-kicker">{feedbackType === "faculty" ? "Faculty feedback" : "CO attainment"}</p>
            <h1>Select a form</h1>
            <p>Submitted forms are marked completed. Open any of them to preview your previous answers.</p>
          </div>

          <div className="feedback-list">
            {loading ? (
              <>
                <SkeletonCard lines={2} />
                <SkeletonCard lines={2} />
                <SkeletonCard lines={2} />
              </>
            ) : filteredFeedbacks.length === 0 ? (
              <div className="feedback-empty-card">No forms available for your current class.</div>
            ) : (
              filteredFeedbacks.map((feedback) => (
                <button key={feedback._id} className="feedback-list-card" onClick={() => startFeedback(feedback)}>
                  <div>
                    <strong>{feedback.subject}</strong>
                    <p>{feedback.semester} • {feedback.questions.length} prompts</p>
                  </div>
                  <span className={`feedback-status-chip ${feedback.submission ? "feedback-status-chip--done" : "feedback-status-chip--pending"}`}>
                    {feedback.submission ? "Completed" : "Pending"}
                  </span>
                </button>
              ))
            )}
          </div>

          <div className="feedback-inline-actions">
            <button className="feedback-ghost-btn" onClick={() => setFeedbackType("")}>
              Change Type
            </button>
            <button className="feedback-ghost-btn" onClick={() => navigate("/student/home")}>
              Dashboard
            </button>
          </div>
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
              <p className="feedback-kicker">{selectedFeedback.type === "faculty" ? "Faculty feedback" : "CO attainment"}</p>
              <h1>{selectedFeedback.subject}</h1>
            </div>
            <span className={`feedback-status-chip ${selectedFeedback.submission ? "feedback-status-chip--done" : "feedback-status-chip--pending"}`}>
              {selectedFeedback.submission ? "Completed" : "Pending"}
            </span>
          </div>
          <p>
            {selectedFeedback.submission
              ? "You already submitted this form. Your answers are shown below in read-only mode."
              : "Complete every question before submitting the form."}
          </p>
        </div>

        <div className="feedback-question-list">
          {selectedFeedback.questions.map((question, index) => (
            <section key={`${selectedFeedback._id}-${index}`} className="feedback-question-card">
              <div className="feedback-question-title">
                <span>{index + 1}</span>
                <div>
                  <strong>{question.question}</strong>
                  <small>{question.type === "rating" ? "Select a rating" : "Write your answer"}</small>
                </div>
              </div>
              {renderAnswerPreview(question, answers[index], index)}
            </section>
          ))}
        </div>

        <div className="feedback-inline-actions">
          {!selectedFeedback.submission ? (
            <button className="feedback-submit-btn" onClick={submitFeedback}>
              Submit Feedback
            </button>
          ) : null}
          <button className="feedback-ghost-btn" onClick={() => setSelectedFeedback(null)}>
            Back to List
          </button>
        </div>
      </div>
    </div>
  );
};

export default GiveFeedback;
