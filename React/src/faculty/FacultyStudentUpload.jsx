import React, { useState } from "react";
import * as XLSX from "xlsx";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import rcti from "../assets/rcti.png";
import "./FacultyStudentUpload.css";
import "../components/CommonNavbar.css";

const FacultyStudentUpload = () => {
    const navigate = useNavigate();
    const [fileData, setFileData] = useState([]);
    const [loading, setLoading] = useState(false);

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            const bstr = evt.target.result;
            const wb = XLSX.read(bstr, { type: "binary" });
            const data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
            console.log("Parsed Excel Data:", data);
            console.log("Total Records Parsed:", data.length);
            setFileData(data);
        };
        reader.readAsBinaryString(file);
    };

    const handleUpload = async () => {
        if (fileData.length === 0) return alert("Please select a file first.");
        console.log("Sending Bulk Upload Request with", fileData.length, "records.");
        setLoading(true);
        try {
            const res = await axios.post("http://localhost:5000/api/students/bulk-register", { students: fileData });
            console.log("Upload Response:", res.data);
            alert(`Bulk synchronization successful! Created: ${res.data.stats.created}, Skipped: ${res.data.stats.skipped}, Errors: ${res.data.stats.errors.length}`);
            navigate("/faculty/home");
        } catch (e) {
            console.error("Upload Error:", e);
            alert("Error during data synchronization.");
        }
        setLoading(false);
    };

    return (
        <div className="faculty-internal-wrapper">
            <div className="common-navbar">
                <div className="nav-left">
                    <img src={rcti} alt="Logo" onClick={() => navigate("/faculty/home")} style={{ cursor: 'pointer' }} />
                </div>
                <div className="nav-center">
                    <h3>Bulk Student Data Sync</h3>
                </div>
                <div className="nav-right">
                    <button onClick={() => navigate("/faculty/home")} className="logout-btn">Back</button>
                </div>
            </div>

            <div className="upload-page-container">
                <div className="upload-main-card">
                    <div className="upload-icon-box">📂</div>
                    <h2>Upload Student Registry</h2>
                    <p>Synchronize student records using Excel/CSV files.</p>

                    <div className="drop-zone-mock">
                        <input type="file" onChange={handleFileUpload} id="file-input" hidden />
                        <label htmlFor="file-input" className="file-label">
                            {fileData.length > 0 ? "File Selected" : "Click to select Excel file"}
                        </label>
                    </div>

                    {fileData.length > 0 && (
                        <div className="file-preview-info">
                            <strong>Target:</strong> {fileData.length} student records detected.
                        </div>
                    )}

                    <div className="upload-actions">
                        <button onClick={handleUpload} disabled={loading || fileData.length === 0} className="start-upload-btn">
                            {loading ? "Processing..." : "Start Synchronization"}
                        </button>
                        <button onClick={() => navigate("/faculty/home")} className="back-dash-btn">Cancel</button>
                    </div>

                    <div className="upload-guidelines">
                        <h4>Required Columns:</h4>
                        <ul>
                            <li>name</li>
                            <li>enrollment</li>
                            <li>email</li>
                            <li>semester</li>
                            <li>division</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FacultyStudentUpload;
