import React, { useState, useEffect } from "react";
import api from "../utils/api";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import { SkeletonCard } from "./Skeleton";
import { withMinimumDelay } from "../utils/withMinimumDelay";
import "../faculty/FacultyWorkspace.css";
import "./Notifications.css";

const Notifications = ({ userType }) => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const user = JSON.parse(localStorage.getItem(userType) || "{}");
  const homeRoute = userType === "student" ? "/student/home" : "/faculty/home";

  const loadNotifications = async () => {
    if (!user?._id) return;
    setLoading(true);
    try {
      const response = await withMinimumDelay(
        api.get(`/api/notifications/${userType}/${user._id}`)
      );
      setNotifications(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user || (!user._id && !user.id && !user.facultyId && !user.enrollment)) {
      alert("Session expired or invalid. Please log in again.");
      navigate(userType === "student" ? "/student-login" : "/faculty-login");
      return;
    }
    loadNotifications();
  }, [user?._id, userType, navigate]);

  const unreadCount = notifications.filter((item) => !item.isRead).length;

  const markOneRead = async (notificationId) => {
    try {
      await api.put(`/api/notifications/read/${notificationId}`);
      setNotifications((current) =>
        current.map((item) => (item._id === notificationId ? { ...item, isRead: true } : item))
      );
    } catch (error) {
      console.error(error);
    }
  };

  const markAllRead = async () => {
    try {
      await api.put(`/api/notifications/read-all/${userType}/${user._id}`);
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="faculty-workspace notifications-shell">
      <header className="faculty-topbar">
        <div className="faculty-topbar__brand">
          <img src={rcti} alt="Logo" onClick={() => navigate(homeRoute)} />
          <div>
            <strong>{userType === "student" ? "Student Notifications" : "Faculty Notifications"}</strong>
            <span>{unreadCount} unread message{unreadCount === 1 ? "" : "s"} in your inbox</span>
          </div>
        </div>
        <div className="faculty-topbar__actions">
          <button className="faculty-secondary-btn" onClick={() => navigate(homeRoute)}>Dashboard</button>
          <button className="faculty-action-btn" onClick={markAllRead} disabled={!notifications.length || unreadCount === 0}>
            Mark All Read
          </button>
        </div>
      </header>

      <div className="faculty-page-body">
        <section className="faculty-hero">
          <div className="faculty-hero__primary">
            <span className="faculty-hero__eyebrow">Inbox</span>
            <h2>{userType === "student" ? "Stay on top of reminders and updates." : "Track reminders and system events in one feed."}</h2>
            <p>
              This inbox now behaves like a real notification center instead of a plain list. New items are highlighted,
              read status is persistent, and you can clear the unread state without leaving the page.
            </p>
            <div className="faculty-hero__meta">
              <span className="faculty-chip faculty-chip--teal">{notifications.length} total notifications</span>
              <span className="faculty-chip">{unreadCount} unread</span>
            </div>
          </div>
          <aside className="faculty-hero__aside">
            <div className="faculty-mini-stat">
              <span>Unread</span>
              <strong>{unreadCount}</strong>
              <p>Unread items remain visually highlighted until you open them or mark them read.</p>
            </div>
            <div className="faculty-mini-stat">
              <span>Refresh State</span>
              <strong>Live fetch</strong>
              <p>Re-open this inbox anytime to pull the latest reminders and updates from the backend.</p>
            </div>
          </aside>
        </section>

        <section className="notifications-list">
          {loading ? (
            Array.from({ length: 4 }).map((_, index) => <SkeletonCard key={index} className="notifications-skeleton" lines={2} />)
          ) : notifications.length === 0 ? (
            <div className="faculty-empty-card">No notifications yet.</div>
          ) : notifications.map((notification) => (
            <article
              key={notification._id}
              className={`notifications-card ${notification.isRead ? "notifications-card--read" : "notifications-card--unread"}`}
            >
              <div className="notifications-card__head">
                <div>
                  <h3>{notification.title}</h3>
                  <p>{notification.message}</p>
                </div>
                {!notification.isRead ? <span className="notifications-chip">New</span> : null}
              </div>

              <div className="notifications-card__meta">
                <span>{notification.type || "notification"}</span>
                <span>{new Date(notification.createdAt).toLocaleString()}</span>
              </div>

              {!notification.isRead ? (
                <div className="notifications-card__actions">
                  <button className="faculty-ghost-btn" onClick={() => markOneRead(notification._id)}>
                    Mark as Read
                  </button>
                </div>
              ) : null}
            </article>
          ))}
        </section>
      </div>
    </div>
  );
};

export default Notifications;
