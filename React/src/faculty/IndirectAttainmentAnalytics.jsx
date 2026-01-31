import React, { useState, useEffect } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { useNavigate } from "react-router-dom";
import { Pie, Bar } from "react-chartjs-2";
import rcti from "../assets/rcti.png";
import {
    Chart as ChartJS,
    ArcElement,
    Tooltip,
    Legend,
    CategoryScale,
    LinearScale,
    BarElement,
    Title
} from "chart.js";
import "./FeedbackAnalytics.css";
import "../components/CommonNavbar.css";

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

const IndirectAttainmentAnalytics = () => {
    const navigate = useNavigate();
    const faculty = JSON.parse(localStorage.getItem("faculty") || "{}");
    const [academicTerm, setAcademicTerm] = useState("");
    const [semester, setSemester] = useState("");
    const [subject, setSubject] = useState("");
    const [semesters, setSemesters] = useState([]);
    const [subjects, setSubjects] = useState([]);
    const [analytics, setAnalytics] = useState(null);

    useEffect(() => {
        const fetchSems = async () => {
            try {
                const res = await axios.get("http://localhost:5000/api/students/semesters");
                setSemesters(res.data);
                if (res.data.length > 0) setSemester(res.data[0]);
            } catch (_) { /* ignore */ }
        };
        fetchSems();
    }, []);

    useEffect(() => {
        if (!semester) return;
        const fetchSubjects = async () => {
            try {
                const semParam = semester.includes("Sem") ? semester : `Sem ${semester}`;
                const res = await axios.get(`http://localhost:5000/api/feedback/faculty/${faculty.facultyId}`, {
                    params: { semester: semParam, type: "indirect-attainment", status: "published" }
                });
                setSubjects([...new Set(res.data.map(f => f.subject))]);
                setSubject("");
            } catch (_) { /* ignore */ }
        };
        fetchSubjects();
    }, [semester, faculty.facultyId]);

    // Filter semesters based on academic term
    const getFilteredSemesters = () => {
        if (!academicTerm) return ["1", "2", "3", "4", "5", "6"];
        if (academicTerm === "Odd") return ["1", "3", "5"];
        if (academicTerm === "Even") return ["2", "4", "6"];
        return ["1", "2", "3", "4", "5", "6"];
    };

    const fetchAnalytics = async () => {
        if (!semester || !subject) return alert("Please select Semester and Subject");
        try {
            const semParam = semester.includes("Sem") ? semester : `Sem ${semester}`;
            const res = await axios.get(`http://localhost:5000/api/feedback/faculty/${faculty.facultyId}`, {
                params: { semester: semParam, subject, type: "indirect-attainment" }
            });
            if (res.data.length > 0) setAnalytics(res.data[0]);
            else setAnalytics(null);
        } catch (_) { /* ignore */ }
    };

    const handleExcelDownload = async () => {
        if (!analytics) {
            alert("Please generate a report first");
            return;
        }

        try {
            const semParam = semester.includes("Sem") ? semester : `Sem ${semester}`;
            const params = {
                facultyId: faculty.facultyId,
                semester: semParam,
                subject
            };

            const res = await axios.get("http://localhost:5000/api/feedback/export/co-attainment", { params });
            const exportData = res.data;

            // Create Excel workbook
            const wb = XLSX.utils.book_new();

            const wsData = [
                ["CO Attainment Analysis Report"],
                [],
                ["Subject", exportData.subject],
                ["Semester", exportData.semester],
                ["Admission Year", exportData.admissionYear],
                ["Academic Term", exportData.academicTerm],
                ["Total Student Responses", exportData.totalStudentResponses],
                [],
                ["CO#", "CO Description", "Rating 1", "Rating 2", "Rating 3", "Total Responses", "Attainment %"],
            ];

            exportData.coAttainments.forEach(co => {
                wsData.push([
                    co.coNumber,
                    co.coDescription,
                    co.rating1Count,
                    co.rating2Count,
                    co.rating3Count,
                    co.totalResponses,
                    co.attainmentPercentage
                ]);
            });

            const ws = XLSX.utils.aoa_to_sheet(wsData);
            XLSX.utils.book_append_sheet(wb, ws, "CO Attainment");

            XLSX.writeFile(wb, `CO_Attainment_${exportData.subject}_${semester}_${new Date().toISOString().split('T')[0]}.xlsx`);
        } catch (err) {
            console.error(err);
            alert("Error downloading Excel file");
        }
    };

    return (
        <div className="faculty-internal-wrapper">
            <div className="common-navbar">
                <div className="nav-left">
                    <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} style={{ cursor: 'pointer' }} />
                </div>
                <div className="nav-center">
                    <h3>CO Attainment Analytics</h3>
                </div>
                <div className="nav-right">
                    <button onClick={() => navigate("/faculty/home")} className="logout-btn">Back</button>
                </div>
            </div>

            <div className="analytics-container">
                <div className="filter-card">
                    <div className="filter-inputs">
                        <div className="filter-group">
                            <label>Academic Term</label>
                            <select value={academicTerm} onChange={e => setAcademicTerm(e.target.value)}>
                                <option value="">All Terms</option>
                                <option value="Odd">Odd</option>
                                <option value="Even">Even</option>
                            </select>
                        </div>
                        <div className="filter-group">
                            <label>Semester</label>
                            <select value={semester} onChange={e => setSemester(e.target.value)}>
                                <option value="">Select Semester</option>
                                {getFilteredSemesters().map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div className="filter-group">
                            <label>Subject</label>
                            <select value={subject} onChange={e => setSubject(e.target.value)} disabled={!semester}>
                                <option value="">Select Subject</option>
                                {subjects.map(sj => <option key={sj} value={sj}>{sj}</option>)}
                            </select>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button onClick={fetchAnalytics} className="status-fetch-btn">Generate Report</button>
                        {analytics && (
                            <button onClick={handleExcelDownload} className="status-fetch-btn" style={{ background: '#10b981' }}>
                                Download Excel
                            </button>
                        )}
                    </div>
                </div>

                {
                    analytics ? (
                        <div className="analytics-dashboard">
                            <div className="stats-row">
                                <div className="stat-box">
                                    <span className="stat-label">Subject</span>
                                    <span className="stat-value">{analytics.subject}</span>
                                </div>
                                <div className="stat-box">
                                    <span className="stat-label">Responses</span>
                                    <span className="stat-value">{analytics.totalResponses}</span>
                                </div>
                                <div className="stat-box teal">
                                    <span className="stat-label">Batch</span>
                                    <span className="stat-value">{analytics.admissionYear}</span>
                                </div>
                            </div>

                            <div className="charts-grid">
                                <div className="chart-item card">
                                    <h3>Course Outcome Attainment (%)</h3>
                                    <div style={{ height: "300px" }}>
                                        <Bar
                                            data={{
                                                labels: analytics.questions.map((_, i) => `CO${i + 1}`),
                                                datasets: [{
                                                    label: 'Attainment %',
                                                    data: analytics.questions.map(q => {
                                                        const total = (q.stats[3] * 3 + q.stats[2] * 2 + q.stats[1] * 1);
                                                        const count = (q.stats[3] + q.stats[2] + q.stats[1]);
                                                        return count > 0 ? (total / (count * 3)) * 100 : 0;
                                                    }),
                                                    backgroundColor: '#0f766e'
                                                }]
                                            }}
                                            options={{ maintainAspectRatio: false }}
                                        />
                                    </div>
                                </div>
                                <div className="chart-item card">
                                    <h3>CO Average Distribution</h3>
                                    <div style={{ height: "300px" }}>
                                        <Pie
                                            data={{
                                                labels: ["High (>80%)", "Moderate (60-80%)", "Low (<60%)"],
                                                datasets: [{
                                                    data: [4, 2, 1], // Mock distribution
                                                    backgroundColor: ["#10b981", "#3b82f6", "#ef4444"]
                                                }]
                                            }}
                                            options={{ maintainAspectRatio: false }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="empty-state-card">
                            Please select a subject to view its CO attainment analysis.
                        </div>
                    )
                }
            </div >
        </div >
    );
};

export default IndirectAttainmentAnalytics;
