import React, { useEffect, useState } from "react";
import axios from "axios";
import rcti from "../assets/rcti.png";
import "./StudentApproval.css";

const StudentApproval = () => {
  const [students, setStudents] = useState([]);

  const loadStudents = async () => {
    const res = await axios.get("http://localhost:5000/api/students");
    setStudents(res.data);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadStudents();
  }, []);

  const approveStudent = async (id) => {
    await axios.put(
      `http://localhost:5000/api/students/approve/${id}`
    );
    loadStudents();
  };

  return (
    <>
      {/* NAVBAR */}
      <div className="faculty-navbar">
        <img src={rcti} alt="RCTI" />
        <h3>Student Approval</h3>
      </div>

      <div className="approval-container">
        <table>
          <thead>
            <tr>
              <th>Enrollment</th>
              <th>Name</th>
              <th>Semester</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {students.map((s) => (
              <tr key={s._id}>
                <td>{s.enrollment}</td>
                <td>{s.name}</td>
                <td>{s.semester}</td>
                <td>
                  {s.approved ? "Approved" : "Pending"}
                </td>
                <td>
                  {!s.approved && (
                    <button onClick={() => approveStudent(s._id)}>
                      Approve
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default StudentApproval;
