-- NEON POSTGRES SCHEMA FOR STUDENT FEEDBACK SYSTEM

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Students Table
CREATE TABLE IF NOT EXISTS students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enrollment TEXT UNIQUE NOT NULL,
    name TEXT,
    email TEXT UNIQUE,
    contact TEXT,
    address TEXT,
    semester TEXT,
    "className" TEXT,
    division TEXT,
    "admissionYear" TEXT,
    password TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Faculty Table
CREATE TABLE IF NOT EXISTS faculty (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "facultyId" TEXT UNIQUE NOT NULL,
    name TEXT,
    email TEXT UNIQUE,
    contact TEXT,
    department TEXT,
    password TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Feedbacks Table
CREATE TABLE IF NOT EXISTS feedbacks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "facultyId" TEXT NOT NULL,
    type TEXT DEFAULT 'faculty', -- 'indirect-attainment' or 'faculty'
    semester TEXT,
    subject TEXT,
    division TEXT,
    "admissionYear" TEXT,
    "academicTerm" TEXT,
    questions JSONB DEFAULT '[]'::jsonb,
    "totalResponses" INTEGER DEFAULT 0,
    status TEXT DEFAULT 'published', -- 'draft' or 'published'
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Feedback Responses Table
CREATE TABLE IF NOT EXISTS feedback_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "studentId" UUID REFERENCES students(id) ON DELETE CASCADE,
    "feedbackId" UUID REFERENCES feedbacks(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    semester TEXT,
    subject TEXT,
    answers JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE("studentId", "feedbackId")
);

-- 5. Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "recipientType" TEXT NOT NULL, -- 'student' or 'faculty'
    "recipientId" UUID NOT NULL,
    "recipientTypeModel" TEXT NOT NULL, -- 'Student' or 'Faculty'
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    "isRead" BOOLEAN DEFAULT false,
    "relatedId" UUID,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Quizzes Table
CREATE TABLE IF NOT EXISTS quizzes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "facultyId" TEXT NOT NULL,
    title TEXT NOT NULL,
    semester TEXT NOT NULL,
    subject TEXT NOT NULL,
    questions JSONB DEFAULT '[]'::jsonb,
    status TEXT DEFAULT 'published',
    "isActive" BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Quiz Responses Table
CREATE TABLE IF NOT EXISTS quiz_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "studentId" UUID REFERENCES students(id) ON DELETE CASCADE,
    "quizId" UUID REFERENCES quizzes(id) ON DELETE CASCADE,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    answers JSONB DEFAULT '[]'::jsonb,
    "submittedAt" TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE("studentId", "quizId")
);

-- 8. OTPs Table
CREATE TABLE IF NOT EXISTS otps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contact TEXT NOT NULL,
    otp TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);
