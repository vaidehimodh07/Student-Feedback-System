import { Routes, Route, Navigate } from "react-router-dom";

/* ===== AUTH & COMMON ===== */
import RoleSelect from "./components/RoleSelect";
import StudentRegister from "./components/StudentRegister";
import StudentLogin from "./components/StudentLogin";
import FacultyLogin from "./components/FacultyLogin";
import Notifications from "./components/Notifications";

/* ===== STUDENT ===== */
import StudentHome from "./student/StudentHome";
import StudentProfile from "./student/StudentProfile";
import GiveFeedback from "./student/GiveFeedback";
import StudentQuiz from "./student/StudentQuiz";
import StudentFeedbackStatus from "./student/StudentFeedbackStatus";

/* ===== FACULTY ===== */
import FacultyHome from "./faculty/FacultyHome";
import CreateFeedback from "./faculty/CreateFeedback";
import ViewFeedback from "./faculty/ViewFeedback";
import FeedbackStatus from "./faculty/FeedbackStatus";
import FacultyProfile from "./faculty/FacultyProfile";
import FacultyDrafts from "./faculty/FacultyDrafts";
import CreateQuiz from "./faculty/CreateQuiz";
import QuizAnalytics from "./faculty/QuizAnalytics";
import IndirectAttainmentAnalytics from "./faculty/IndirectAttainmentAnalytics";
import FacultyStudentUpload from "./faculty/FacultyStudentUpload";
import AcademicYearManagement from "./faculty/AcademicYearManagement";
import StudentManagement from "./faculty/StudentManagement";

function App() {
  return (
    <Routes>
      {/* ===== DEFAULT / ROLE SELECT ===== */}
      <Route path="/" element={<RoleSelect />} />

      {/* ===== AUTH ROUTES ===== */}
      {/* <Route path="/student-register" element={<StudentRegister />} /> */}
      <Route path="/student-login" element={<StudentLogin />} />
      <Route path="/faculty-login" element={<FacultyLogin />} />

      {/* ===== STUDENT ROUTES ===== */}
      <Route path="/student/home" element={<StudentHome />} />
      <Route path="/student/profile" element={<StudentProfile />} />
      <Route path="/student/give-feedback" element={<GiveFeedback />} />
      <Route path="/student/quiz" element={<StudentQuiz />} />
      <Route path="/student/feedback-status" element={<StudentFeedbackStatus />} />
      <Route path="/student/notifications" element={<Notifications userType="student" />} />

      {/* ===== FACULTY ROUTES ===== */}
      <Route path="/faculty/home" element={<FacultyHome />} />
      <Route path="/faculty/create-feedback" element={<CreateFeedback />} />
      <Route path="/faculty/view-feedback" element={<ViewFeedback />} />
      <Route path="/faculty/drafts" element={<FacultyDrafts />} />
      <Route path="/faculty/feedback-status" element={<FeedbackStatus />} />
      <Route path="/faculty/profile" element={<FacultyProfile />} />
      <Route path="/faculty/create-quiz" element={<CreateQuiz />} />
      <Route path="/faculty/quiz-analytics" element={<QuizAnalytics />} />
      <Route path="/faculty/indirect-attainment-analytics" element={<IndirectAttainmentAnalytics />} />
        <Route path="/faculty/upload-students" element={<FacultyStudentUpload />} />
        <Route path="/faculty/manage-students" element={<StudentManagement />} />
        <Route path="/faculty/academic-years" element={<AcademicYearManagement />} />
      <Route path="/faculty/notifications" element={<Notifications userType="faculty" />} />

      {/* ===== FALLBACK ===== */}
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

export default App;
