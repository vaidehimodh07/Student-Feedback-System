-- Adds admissionYear to the students table for existing deployed databases.
-- Safe to run multiple times.
ALTER TABLE students ADD COLUMN IF NOT EXISTS "admissionYear" TEXT;
