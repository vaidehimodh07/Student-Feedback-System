-- Adds academicYear to the quizzes table for existing deployed databases.
-- Quizzes are scoped to the academic year they were created for so that a quiz
-- from a previous year never appears in new academic-year students' accounts.
-- Safe to run multiple times.
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS "academicYear" TEXT;
