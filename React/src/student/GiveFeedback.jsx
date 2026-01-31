import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "./GiveFeedback.css";

const GiveFeedback = () => {
  const student = JSON.parse(localStorage.getItem("student"));
  const navigate = useNavigate();

  useEffect(() => {
    if (!student || student === "undefined") {
      navigate("/student-login");
    }
  }, [navigate, student]);

  const [feedbackType, setFeedbackType] = useState(""); // "indirect-attainment" or "faculty"
  const [feedbacks, setFeedbacks] = useState([]);
  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [answers, setAnswers] = useState([]);

  useEffect(() => {
    const fetchFeedbacks = async () => {
      try {
        // Normalization: Extract numerical semester (e.g., "IT63" -> "6")
        const semNum = student.semester.match(/\d/)?.[0] || student.semester;

        // The student's semester field often contains the class name (e.g., "IT63")
        const className = student.className || student.division || "";

        const res = await axios.get(
          `http://localhost:5000/api/feedback?semester=${semNum}&division=${className}`
        );
        setFeedbacks(res.data);
      } catch (err) {
        console.error(err);
      }
    };

    fetchFeedbacks();
  }, [student.semester]);

  // Filter feedbacks based on selected type
  const filteredFeedbacks = feedbacks.filter(fb => fb.type === feedbackType);

  const startFeedback = (feedback) => {
    setSelectedFeedback(feedback);
    setAnswers(new Array(feedback.questions.length).fill(""));
  };

  const submitFeedback = async () => {
    // Validation: Ensure all questions are answered
    const unanswered = answers.some(ans => ans === "" || ans === null);
    if (unanswered) {
      alert("Please answer all questions before submitting.");
      return;
    }
    try {
      await axios.post("http://localhost:5000/api/feedback/submit", {
        studentId: student._id,
        feedbackId: selectedFeedback._id,
        answers,
      });

      alert("Feedback submitted successfully");
      setSelectedFeedback(null);
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || "Error submitting feedback");
    }
  };

  // ===== STEP 1: SELECT FEEDBACK TYPE =====
  if (!feedbackType) {
    return (
      <div className="feedback-container">
        <div className="feedback-card">
          <h2>Select Feedback Type</h2>
          <p style={{ color: "#64748b", marginBottom: "20px" }}>
            Choose the type of feedback you want to submit:
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <button
              className="select-btn"
              onClick={() => setFeedbackType("indirect-attainment")}
              style={{
                background: "#f0fdfa",
                border: "2px solid #0f766e",
                color: "#0f766e",
                padding: "16px",
                fontSize: "16px"
              }}
            >
              📊 Indirect Attainment Feedback
              <span style={{ display: "block", fontSize: "12px", marginTop: "4px", fontWeight: "normal" }}>
                Subject-wise Course Outcome feedback
              </span>
            </button>

            <button
              className="select-btn"
              onClick={() => setFeedbackType("faculty")}
              style={{
                background: "#f5f3ff",
                border: "2px solid #7c3aed",
                color: "#7c3aed",
                padding: "16px",
                fontSize: "16px"
              }}
            >
              👨‍🏫 Faculty Feedback
              <span style={{ display: "block", fontSize: "12px", marginTop: "4px", fontWeight: "normal" }}>
                General feedback about teaching
              </span>
            </button>
          </div>

          <button
            className="back-dashboard-btn"
            onClick={() => navigate("/student/home")}
            style={{ marginTop: "20px" }}
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // ===== STEP 2: SELECT SPECIFIC FEEDBACK =====
  if (!selectedFeedback) {
    return (
      <div className="feedback-container">
        <div className="feedback-card">
          <h2>
            {feedbackType === "indirect-attainment"
              ? "📊 Indirect Attainment Feedback"
              : "👨‍🏫 Faculty Feedback"}
          </h2>

          {filteredFeedbacks.length === 0 ? (
            <p style={{ color: "#64748b", textAlign: "center", padding: "20px" }}>
              No {feedbackType === "indirect-attainment" ? "Indirect Attainment" : "Faculty"} feedback available for your semester.
            </p>
          ) : (
            <>
              <p style={{ color: "#64748b", marginBottom: "16px" }}>
                Select a feedback form to fill:
              </p>
              {filteredFeedbacks.map((fb) => (
                <button
                  key={fb._id}
                  className="select-btn"
                  onClick={() => startFeedback(fb)}
                >
                  {fb.subject} ({fb.semester})
                </button>
              ))}
            </>
          )}

          <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
            <button
              className="back-dashboard-btn"
              onClick={() => setFeedbackType("")}
              style={{ flex: 1 }}
            >
              ← Change Type
            </button>
            <button
              className="back-dashboard-btn"
              onClick={() => navigate("/student/home")}
              style={{ flex: 1 }}
            >
              ← Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== STEP 3: GIVE FEEDBACK FORM =====
  return (
    <div className="feedback-container">
      <div className="feedback-card">
        <h2>{selectedFeedback.subject}</h2>
        <p style={{ color: "#64748b", marginBottom: "16px" }}>
          {feedbackType === "indirect-attainment" ? "Course Outcome Ratings" : "Faculty Feedback"}
        </p>

        {selectedFeedback.questions.map((q, i) => (
          <div className="feedback-question" key={i}>
            <p>{q.question}</p>

            {q.type === "rating" ? (
              <div className="rating-group">
                {[1, 2, 3].map((r) => (
                  <label key={r}>
                    <input
                      type="radio"
                      name={`q${i}`}
                      checked={answers[i] === r}
                      onChange={() => {
                        const temp = [...answers];
                        temp[i] = r;
                        setAnswers(temp);
                      }}
                    />
                    {r}
                  </label>
                ))}
              </div>
            ) : (
              <textarea
                className="text-answer-input"
                placeholder="Enter your answer..."
                value={answers[i] || ""}
                onChange={(e) => {
                  const temp = [...answers];
                  temp[i] = e.target.value;
                  setAnswers(temp);
                }}
                rows={3}
                style={{ width: "100%", padding: "10px", marginTop: "5px", borderRadius: "5px", border: "1px solid #cbd5e1" }}
              />
            )}
          </div>
        ))}

        <button className="submit-btn" onClick={submitFeedback}>
          Submit Feedback
        </button>

        <button
          className="back-dashboard-btn"
          onClick={() => setSelectedFeedback(null)}
          style={{ marginTop: "10px" }}
        >
          ← Back to List
        </button>
      </div>
    </div>
  );
};

export default GiveFeedback;
