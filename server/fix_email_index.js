const mongoose = require("mongoose");
require("dotenv").config();

const fixIndex = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Connected to DB");

        const collection = mongoose.connection.collection("students");

        // List indexes
        const indexes = await collection.indexes();
        console.log("Current Indexes:", indexes);

        // Drop email index if exists
        const emailIndex = indexes.find(idx => idx.name === "email_1");
        if (emailIndex) {
            console.log("Found conflicting 'email_1' index. Dropping it...");
            await collection.dropIndex("email_1");
            console.log("Draft 'email_1' index dropped successfully.");
            console.log("Please restart your server (npm start) to let Mongoose recreate it with 'sparse: true'.");
        } else {
            console.log("'email_1' index not found. No action needed.");
        }

        process.exit(0);
    } catch (err) {
        console.error("Error fixing index:", err);
        process.exit(1);
    }
};

fixIndex();
