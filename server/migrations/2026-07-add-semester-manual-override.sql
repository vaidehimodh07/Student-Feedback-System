-- Adds semesterManualOverride to the students table for existing deployed databases.
-- When true, the admissionYear auto-sync (studentController.js) leaves the
-- student's semester alone instead of recomputing it — used for detained
-- students whose semester a faculty member has corrected by hand.
-- Safe to run multiple times.
ALTER TABLE students ADD COLUMN IF NOT EXISTS "semesterManualOverride" BOOLEAN DEFAULT FALSE;
