import supabase from "../config/supabase.js";
import { calculateSemesterForAcademicYear } from "../utils/normalization.js";
import { serializeRecord } from "../utils/serializeRecord.js";

/* ===== GET ALL ACADEMIC YEARS ===== */
export const getAcademicYears = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from("academic_years")
            .select("*")
            .order("year", { ascending: false });

        if (error) throw error;
        res.json(serializeRecord(data));
    } catch (err) {
        console.error("[getAcademicYears] Error:", err.message);
        res.status(500).json({ error: err.message });
    }
};

/* ===== CREATE NEW ACADEMIC YEAR + BATCH PROMOTE STUDENTS ===== */
export const createAcademicYear = async (req, res) => {
    try {
        const { year, label, setAsCurrent } = req.body;

        if (!year) {
            return res.status(400).json({ error: "Academic year (e.g. '2026-27') is required." });
        }

        // Validate format: "YYYY-YY" or "YYYY-YYYY"
        if (!/^\d{4}-\d{2,4}$/.test(year.trim())) {
            return res.status(400).json({ error: "Academic year must be in format YYYY-YY (e.g. '2026-27')." });
        }

        // Check for duplicate
        const { data: existing } = await supabase
            .from("academic_years")
            .select("id")
            .eq("year", year.trim())
            .maybeSingle();

        if (existing) {
            return res.status(409).json({ error: `Academic year '${year}' already exists.` });
        }

        // If setAsCurrent, unset all others first
        if (setAsCurrent) {
            await supabase
                .from("academic_years")
                .update({ is_current: false })
                .eq("is_current", true);
        }

        // Insert the new academic year
        const { data: newYear, error: insertError } = await supabase
            .from("academic_years")
            .insert([{
                year: year.trim(),
                label: label?.trim() || `Academic Year ${year.trim()}`,
                is_current: !!setAsCurrent
            }])
            .select()
            .single();

        if (insertError) throw new Error(typeof insertError === "string" ? insertError : JSON.stringify(insertError));

        res.status(201).json({
            message: `Academic year '${year}' created.`,
            academicYear: serializeRecord(newYear)
        });
    } catch (err) {
        console.error("[createAcademicYear] Error:", err.message);
        res.status(500).json({ error: err.message });
    }
};

/* ===== SET CURRENT ACADEMIC YEAR ===== */
export const setCurrentYear = async (req, res) => {
    try {
        const { id } = req.params;

        // Unset all current flags
        await supabase
            .from("academic_years")
            .update({ is_current: false })
            .eq("is_current", true);

        // Set the selected year as current
        const { data: updated, error } = await supabase
            .from("academic_years")
            .update({ is_current: true })
            .eq("id", id)
            .select()
            .single();

        if (error || !updated) {
            return res.status(404).json({ error: "Academic year not found." });
        }

        res.json({ message: `'${updated.year}' is now the current academic year.`, academicYear: serializeRecord(updated) });
    } catch (err) {
        console.error("[setCurrentYear] Error:", err.message);
        res.status(500).json({ error: err.message });
    }
};

/* ===== PREVIEW PROMOTION (before creating a year) ===== */
export const previewPromotion = async (req, res) => {
    try {
        const { year } = req.query;
        if (!year) return res.status(400).json({ error: "year query param required" });

        const { data: students, error } = await supabase
            .from("students")
            .select("id, admissionYear, semester, semesterManualOverride, status");

        if (error) throw error;

        let willPromote = 0;
        let willGraduate = 0;
        let willSkip = 0;

        for (const student of students) {
            if (!student.admissionYear || student.status === "graduated" || student.semesterManualOverride) {
                willSkip++;
                continue;
            }
            const { semester, shouldGraduate } = calculateSemesterForAcademicYear(student.admissionYear, year);
            if (shouldGraduate) {
                willGraduate++;
            } else {
                const currentSem = String(student.semester || "");
                if (currentSem !== String(semester)) {
                    willPromote++;
                } else {
                    willSkip++;
                }
            }
        }

        res.json({ willPromote, willGraduate, willSkip, totalStudents: students.length });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

