-- Adds className to the feedbacks table so each feedback form can target a
-- real class (e.g. "41") independently of the division (e.g. "412").
-- Previously the class-like value was stored in the `division` column.
-- Safe to run multiple times.
ALTER TABLE feedbacks ADD COLUMN IF NOT EXISTS "className" TEXT;
