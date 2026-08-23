/**
 * Normalizes semester and class strings for consistency across the system.
 */

/**
 * Extracts the numerical semester from various formats.
 * "Sem 6" -> "6"
 * "IT63" -> "6"
 * "6" -> "6"
 * @param {string} semStr 
 * @returns {string} Normalized numerical semester string
 */
const normalizeSemester = (semStr) => {
    if (!semStr) return "";
    const match = String(semStr).match(/[1-8]/);
    return match ? match[0] : String(semStr);
};

/**
 * Returns the "Sem X" format used in some parts of the system.
 * @param {string} semStr 
 * @returns {string} "Sem X" format
 */
const toSemFormat = (semStr) => {
    const num = normalizeSemester(semStr);
    return num ? `Sem ${num}` : semStr;
};

/**
 * Identifies if a string is a class name (e.g., IT63) vs a general semester (e.g., Sem 6)
 * @param {string} str 
 * @returns {boolean}
 */
const isClassName = (str) => {
    return /^[A-Z]{2,}\d{2,}$/i.test(str);
};

/**
 * Auto-calculates a student's CURRENT semester from their admission year,
 * based on the standard GTU (Gujarat Technological University) academic
 * calendar that all GTU-affiliated diploma/degree colleges — including
 * government diploma colleges — follow:
 *
 *   - Odd semesters (1, 3, 5, 7) run roughly August -> December
 *   - Even semesters (2, 4, 6, 8) run roughly January -> June
 *   - June/July is the transition month between an even semester ending
 *     and the next odd semester beginning (results + admission window)
 *
 * A student admitted in "admissionYear" (the year they started semester 1,
 * e.g. 2024) progresses two semesters per 12 months:
 *   Aug-Dec  Year 0      -> Sem 1
 *   Jan-Jun  Year 1       -> Sem 2
 *   Aug-Dec  Year 1       -> Sem 3
 *   Jan-Jun  Year 2       -> Sem 4
 *   ...and so on, capped at Sem 6 — this is a 3-year (6-semester) diploma
 *   program, not an 8-semester degree.
 *
 * This does NOT account for a student being detained (held back a year for
 * failing a semester). Auto-calculation from admission year alone can't
 * know that happened — it just keeps counting forward from the admission
 * date. Detained students need a manual override (see
 * `semesterManualOverride` handling in studentController.js) so the
 * auto-sync stops fighting a faculty-corrected semester.
 *
 * This is intentionally a reasonable approximation, not an exact academic
 * calendar (GTU shifts exact start/end dates by a few weeks most years) —
 * good enough to auto-advance students between semesters without a faculty
 * member manually editing every record twice a year.
 *
 * @param {number|string} admissionYear - the calendar year the student
 *   started Semester 1 (e.g. 2024, or "2024-25" — the first 4 digits are used)
 * @param {Date} [asOf] - the date to calculate the semester as of (defaults to now)
 * @returns {number} the current semester number, 1-6
 */
const calculateCurrentSemester = (admissionYear, asOf = new Date()) => {
    const startYear = parseInt(String(admissionYear).match(/\d{4}/)?.[0], 10);
    if (!startYear || Number.isNaN(startYear)) return 1;

    const now = asOf;
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-12

    // Academic year index: 0 for the admission year's Aug-Dec term, plus
    // however many Aug-Dec cycles have passed since. July counts as still
    // being in the previous academic year's even term (results/holiday
    // month) rather than the next one, so students aren't bumped early.
    let yearsElapsed = currentYear - startYear;
    const isOddTerm = currentMonth >= 8; // Aug-Dec => next odd semester begun
    const isEvenTerm = currentMonth >= 1 && currentMonth <= 6; // Jan-Jun

    let semester;
    if (isOddTerm) {
        // Aug-Dec of (startYear + yearsElapsed) => odd semester 1,3,5,7
        semester = yearsElapsed * 2 + 1;
    } else if (isEvenTerm) {
        // Jan-Jun of (startYear + yearsElapsed) => even semester 2,4,6,8
        // yearsElapsed here already accounts for the calendar year having
        // ticked over past the admission year.
        semester = yearsElapsed * 2;
    } else {
        // July: transition month, treat as still finishing the previous even semester.
        semester = yearsElapsed * 2;
    }

    if (semester < 1) semester = 1;
    if (semester > 6) semester = 6;

    return semester;
};

/**
 * Calculates a student's semester at the START of a given academic year,
 * without depending on the system clock.
 *
 * Used when a new academic year is created and all students need to be
 * batch-promoted to the correct semester for that year.
 *
 * Progression model (GTU 3-year diploma, 6 semesters):
 *   - Odd semester (1, 3, 5) = first half of the academic year
 *   - Each academic year advances a student by 2 semesters
 *
 * Examples:
 *   admissionYear="2025-26", targetAcademicYear="2025-26" → 1
 *   admissionYear="2025-26", targetAcademicYear="2026-27" → 3
 *   admissionYear="2025-26", targetAcademicYear="2027-28" → 5
 *   admissionYear="2024-25", targetAcademicYear="2026-27" → 5
 *   admissionYear="2023-24", targetAcademicYear="2026-27" → 7 (capped to 6 + graduated)
 *
 * @param {string|number} admissionYear  - e.g. "2024-25" or 2024
 * @param {string|number} targetAcademicYear - e.g. "2026-27" or 2026
 * @returns {{ semester: number, shouldGraduate: boolean }}
 */
const calculateSemesterForAcademicYear = (admissionYear, targetAcademicYear) => {
    const admStart = parseInt(String(admissionYear).match(/\d{4}/)?.[0], 10);
    const targetStart = parseInt(String(targetAcademicYear).match(/\d{4}/)?.[0], 10);

    if (!admStart || !targetStart || Number.isNaN(admStart) || Number.isNaN(targetStart)) {
        return { semester: 1, shouldGraduate: false };
    }

    const yearsElapsed = targetStart - admStart;
    // At the start (odd term) of each academic year, the semester is:
    //   year 0 → sem 1, year 1 → sem 3, year 2 → sem 5, year 3 → sem 7 (graduate)
    const rawSemester = yearsElapsed * 2 + 1;

    if (rawSemester < 1) return { semester: 1, shouldGraduate: false };
    if (rawSemester > 6) return { semester: 6, shouldGraduate: true };
    return { semester: rawSemester, shouldGraduate: false };
};

export { normalizeSemester, toSemFormat, isClassName, calculateCurrentSemester, calculateSemesterForAcademicYear };
