import React, { useEffect, useMemo, useState } from "react";
import api from "../utils/api";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./FacultyDrafts.css";
import "./FacultyWorkspace.css";

const FacultyDrafts = () => {
  const navigate = useNavigate();
  const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
  const [feedbackDrafts, setFeedbackDrafts] = useState([]);
  const [quizDrafts, setQuizDrafts] = useState([]);

  useEffect(() => {
    if (!faculty || !faculty.facultyId) {
      alert("Faculty session invalid. Please log in again.");
      navigate("/faculty-login");
      return;
    }

    const fetchDrafts = async () => {
      try {
        const [feedbackResponse, quizResponse] = await Promise.all([
          api.get(`/api/feedback/faculty/${faculty.facultyId}`, { params: { status: "draft" } }),
          api.get(`/api/quiz/faculty/${faculty.facultyId}`, { params: { status: "draft" } })
        ]);
        setFeedbackDrafts(feedbackResponse.data);
        setQuizDrafts(quizResponse.data);
      } catch (error) {
        console.error(error);
      }
    };

    fetchDrafts();
  }, [faculty.facultyId, navigate]);

  const draftItems = useMemo(
    () => [
      ...feedbackDrafts.map((item) => ({ ...item, draftKind: "feedback" })),
      ...quizDrafts.map((item) => ({ ...item, draftKind: "quiz" }))
    ].sort((left, right) => new Date(right.updatedAt || right.createdAt) - new Date(left.updatedAt || left.createdAt)),
    [feedbackDrafts, quizDrafts]
  );

  const handleEdit = (draft) => {
    if (draft.draftKind === "quiz") {
      navigate("/faculty/create-quiz", { state: { editMode: true, quizData: draft } });
      return;
    }

    navigate("/faculty/create-feedback", { state: { editMode: true, feedbackData: draft } });
  };

  const handleDelete = async (draft) => {
    if (!window.confirm("Delete this draft permanently?")) return;

    try {
      if (draft.draftKind === "quiz") {
        await api.delete(`/api/quiz/delete/${draft._id}`);
        setQuizDrafts((current) => current.filter((item) => item._id !== draft._id));
        return;
      }

      await api.delete(`/api/feedback/delete/${draft._id}`);
      setFeedbackDrafts((current) => current.filter((item) => item._id !== draft._id));
    } catch (error) {
      console.error(error);
      alert("Failed to delete draft.");
    }
  };

  return (
    <div className="faculty-workspace">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} />
          <div>
            <strong>Draft Workspace</strong>
            <span>Resume unfinished feedback and quiz drafts</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button onClick={() => navigate("/faculty/home")} className="faculty-action-btn">Back to Dashboard</button>
        </div>
      </header>

      <div className="faculty-page-body drafts-container">
        <div className="drafts-header-card">
          <div>
            <p className="drafts-kicker">Resume unfinished work</p>
            <h2>{draftItems.length} draft items ready to continue</h2>
          </div>
          <div className="drafts-metrics">
            <span>Feedback: {feedbackDrafts.length}</span>
            <span>Quiz: {quizDrafts.length}</span>
          </div>
        </div>

        <div className="drafts-list-area">
          {!draftItems.length ? (
            <div className="faculty-empty-card">No saved drafts found.</div>
          ) : draftItems.map((draft) => (
            <div key={draft._id} className={`draft-item-card draft-item-card--${draft.draftKind}`}>
              <div className="draft-info">
                <div className="draft-kind-chip">
                  {draft.draftKind === "quiz" ? "Quiz Draft" : "Feedback Draft"}
                </div>
                <h3>{draft.title || draft.subject || "Untitled Draft"}</h3>
                <p>
                  {draft.semester} • {draft.subject || draft.division || "General"}
                  {draft.draftKind === "feedback" ? ` • ${draft.type === "indirect-attainment" ? "CO Attainment" : "Faculty Feedback"}` : ""}
                </p>
                <span className="last-updated">
                  Updated: {new Date(draft.updatedAt || draft.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="draft-actions">
                <button onClick={() => handleEdit(draft)} className="edit-draft-btn">Edit</button>
                <button onClick={() => handleDelete(draft)} className="delete-draft-btn">Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default FacultyDrafts;
