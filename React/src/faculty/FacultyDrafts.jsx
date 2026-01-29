import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./FacultyDrafts.css";
import "../components/CommonNavbar.css";

const FacultyDrafts = () => {
    const navigate = useNavigate();
    const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
    const [drafts, setDrafts] = useState([]);

    useEffect(() => {
        const fetchDrafts = async () => {
            try {
                const res = await axios.get(`http://localhost:5000/api/feedback/faculty/${faculty.facultyId}`, {
                    params: { status: "draft" }
                });
                setDrafts(res.data);
            } catch (e) { console.error(e); }
        };
        fetchDrafts();
    }, [faculty.facultyId]);

    const handleEdit = (fb) => {
        navigate("/faculty/create-feedback", { state: { editMode: true, feedbackData: fb } });
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Delete this draft permanently?")) return;
        try {
            await axios.delete(`http://localhost:5000/api/feedback/delete/${id}`);
            setDrafts(drafts.filter(d => d._id !== id));
        } catch (e) { console.error(e); }
    };

    return (
        <div className="faculty-internal-wrapper">
            <div className="common-navbar">
                <div className="nav-left">
                    <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} style={{ cursor: 'pointer' }} />
                </div>
                <div className="nav-center">
                    <h3>Saved Drafts</h3>
                </div>
                <div className="nav-right">
                    <button onClick={() => navigate("/faculty/home")} className="logout-btn">Back</button>
                </div>
            </div>

            <div className="drafts-container">
                <div className="drafts-list-area">
                    {drafts.length === 0 ? (
                        <div className="empty-drafts">No saved drafts found.</div>
                    ) : drafts.map(d => (
                        <div key={d._id} className="draft-item-card">
                            <div className="draft-info">
                                <h3>{d.subject || "Untitled Subject"}</h3>
                                <p>{d.semester} • {d.division} • {d.type === 'indirect-attainment' ? 'CO Attainment' : 'Faculty Feedback'}</p>
                                <span className="last-updated">Updated: {new Date(d.updatedAt).toLocaleDateString()}</span>
                            </div>
                            <div className="draft-actions">
                                <button onClick={() => handleEdit(d)} className="edit-draft-btn">Edit</button>
                                <button onClick={() => handleDelete(d._id)} className="delete-draft-btn">🗑️</button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div >
    );
};

export default FacultyDrafts;
