const mongoose = require("mongoose");
const Student = require("./server/models/Student");
const Quiz = require("./server/models/Quiz");
const QuizResponse = require("./server/models/QuizResponse");

// Connect to DB
mongoose.connect("mongodb://localhost:27017/feedback_system", {
    useNewUrlParser: true,
    useUnifiedTopology: true
}).then(async () => {
    console.log("Connected to DB");

    // 1. Check Quizzes
    const quizzes = await Quiz.find({});
    console.log("\n--- Quizzes ---");
    quizzes.forEach(q => console.log(`Quiz: ${q.title}, ID: ${q._id}, Sem: '${q.semester}'`));

    // 2. Check Students
    const students = await Student.find({});
    console.log("\n--- Students ---");
    students.forEach(s => console.log(`Student: ${s.name}, ID: ${s._id}, Sem: '${s.semester}'`));

    // 3. Check Responses
    const responses = await QuizResponse.find({});
    console.log("\n--- Responses ---");
    responses.forEach(r => console.log(`Response: QuizID: ${r.quizId}, StudentID: ${r.studentId}, Score: ${r.score}`));

    mongoose.disconnect();
}).catch(err => {
    console.error(err);
});
