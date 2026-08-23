-- Adds academicYear to the students table for existing deployed databases.
-- Unlike admissionYear (the fixed year the student was admitted), academicYear
-- is the year/cycle the student is CURRENTLY in, updated manually in Student
-- Management now that creating an academic year no longer auto-promotes
-- students. Safe to run multiple times.
ALTER TABLE students ADD COLUMN IF NOT EXISTS "academicYear" TEXT;
