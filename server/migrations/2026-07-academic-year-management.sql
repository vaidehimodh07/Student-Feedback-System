-- ============================================================
-- MIGRATION: Academic Year Management System
-- Date: 2026-07-26
-- Description:
--   1. Creates the academic_years table with seed data
--   2. Adds academicYear column to feedbacks (nullable, backward-compatible)
--   3. Adds status column to students for graduation tracking
-- Safe to run multiple times (IF NOT EXISTS / ON CONFLICT DO NOTHING).
-- ============================================================

-- ── 1. ACADEMIC YEARS TABLE ──────────────────────────────────
CREATE TABLE IF NOT EXISTS academic_years (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    year        TEXT UNIQUE NOT NULL,       -- e.g. "2025-26"
    label       TEXT,                       -- e.g. "Academic Year 2025-26"
    is_current  BOOLEAN DEFAULT false,
    created_at  TIMESTAMPTZ DEFAULT now()
);

-- Seed existing years already in use in the system.
-- is_current = true is set on the most recent year; adjust as needed.
INSERT INTO academic_years (year, label, is_current) VALUES
    ('2023-24', 'Academic Year 2023-24', false),
    ('2024-25', 'Academic Year 2024-25', false),
    ('2025-26', 'Academic Year 2025-26', true),
    ('2026-27', 'Academic Year 2026-27', false)
ON CONFLICT (year) DO NOTHING;

-- ── 2. ADD academicYear COLUMN TO feedbacks ───────────────────
-- Nullable so all pre-existing feedback rows remain valid.
-- New feedback records created after this migration will carry the
-- academic year they were published under, enabling year-scoped filtering.
ALTER TABLE feedbacks
    ADD COLUMN IF NOT EXISTS "academicYear" TEXT;

-- ── 3. ADD status COLUMN TO students ─────────────────────────
-- Defaults to 'active'. Set to 'graduated' automatically when a student's
-- calculated semester exceeds Semester 6 during academic year creation.
ALTER TABLE students
    ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';
