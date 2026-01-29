const mongoose = require("mongoose");
const Faculty = require("./server/models/Faculty");

mongoose.connect("mongodb://localhost:27017/college-erp", {
    useNewUrlParser: true,
    useUnifiedTopology: true,
})
    .then(async () => {
        console.log("Connected to DB");

        const email = "vaidehimodh2007@gmail.com";
        const faculty = await Faculty.findOne({ email });

        if (faculty) {
            console.log("✅ FOUND FACULTY:", faculty);
        } else {
            console.log("❌ FACULTY NOT FOUND with email:", email);
        }

        mongoose.connection.close();
    })
    .catch(err => console.error(err));
