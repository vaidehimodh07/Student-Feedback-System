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

module.exports = {
    normalizeSemester,
    toSemFormat,
    isClassName
};
