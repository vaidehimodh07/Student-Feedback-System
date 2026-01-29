import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "../components/CommonNavbar.css";

const Notifications = ({ userType }) => {
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const user = JSON.parse(localStorage.getItem(userType) || "{}");

    useEffect(() => {
        if (!user?._id) return;
        const fetchNotifs = async () => {
            try {
                const res = await axios.get(`http://localhost:5000/api/notifications/${userType}/${user._id}`);
                setNotifications(res.data);
            } catch (e) { console.error(e); }
        };
        fetchNotifs();
    }, [user?._id, userType]);

    return (
        <div className="faculty-internal-wrapper" style={{ background: '#f1f5f9', minHeight: '100vh' }}>
            <div className="common-navbar">
                <div className="nav-left">
                    <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} style={{ cursor: 'pointer' }} />
                </div>
                <div className="nav-center">
                    <h3>Notifications Centeral</h3>
                </div>
                <div className="nav-right">
                    <button onClick={() => navigate(-1)} className="logout-btn">Back</button>
                </div>
            </div>

            <div style={{ padding: "40px 24px", maxWidth: '800px', margin: '0 auto' }}>
                <div className="notif-list">
                    {notifications.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '50px', background: 'white', borderRadius: '8px', color: '#6b7280' }}>
                            No notifications yet.
                        </div>
                    ) : notifications.map(n => (
                        <div key={n._id} style={{
                            background: "white",
                            padding: "20px",
                            borderRadius: "8px",
                            marginBottom: "15px",
                            boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
                            borderLeft: n.isRead ? "none" : "5px solid #0f766e"
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <h4 style={{ margin: '0 0 8px', color: '#111827' }}>{n.title}</h4>
                                {!n.isRead && <span style={{ fontSize: '10px', background: '#0f766e', color: 'white', padding: '2px 6px', borderRadius: '4px' }}>New</span>}
                            </div>
                            <p style={{ margin: '0 0 10px', color: '#4b5563', fontSize: '14px' }}>{n.message}</p>
                            <small style={{ color: '#9ca3af' }}>{new Date(n.createdAt).toLocaleString()}</small>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default Notifications;
