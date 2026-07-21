/**
 * 🏛️ Hubverse Data Normalizer
 * Standardizes user-provided strings (Institutes, Memberships, Years)
 * to ensure database consistency and audit-ready reporting.
 */

export const normalizeInstitute = (s) => {
    if (!s) return "";
    return String(s)
        .toUpperCase()
        .trim()
        .replace(/[‘’']/g, '')        // Aggressive: Remove all types of apostrophes for perfect matching
        .replace(/\s+AND\s+/g, ' ')   // Remove ' AND '
        .replace(/\s&\s/g, ' ')       // Remove ' & '
        .replace(/,/g, '')            // Remove commas
        .replace(/\./g, '')           // Remove dots
        .replace(/\s+/g, ' ');        // Remove extra spaces
};



export const normalizeYear = (y) => {
    if (!y) return "N/A";
    
    // 🧹 Clean and standardize the input
    let val = String(y)
        .toUpperCase()
        .trim()
        .replace(/\s+/g, ' ')  // Collapse multiple spaces
        .replace(/[^A-Z0-9 ]/g, ''); // Remove special characters
    
    // Quick Map for variations
    const map = {
        "1": "1ST YEAR", "1ST": "1ST YEAR", "FIRST": "1ST YEAR", "1ST YEAR": "1ST YEAR", "1ND": "1ST YEAR", "1RD": "1ST YEAR", "1TH": "1ST YEAR", "FE": "1ST YEAR",
        "2": "2ND YEAR", "2ND": "2ND YEAR", "SECOND": "2ND YEAR", "2ND YEAR": "2ND YEAR", "2RD": "2ND YEAR", "2ST": "2ND YEAR", "2TH": "2ND YEAR", "SE": "2ND YEAR",
        "3": "3RD YEAR", "3RD": "3RD YEAR", "THIRD": "3RD YEAR", "3RD YEAR": "3RD YEAR", "3ST": "3RD YEAR", "3ND": "3RD YEAR", "3TH": "3RD YEAR", "TE": "3RD YEAR",
        "4": "4TH YEAR", "4TH": "4TH YEAR", "FOURTH": "4TH YEAR", "4TH YEAR": "4TH YEAR", "4ST": "4TH YEAR", "4ND": "4TH YEAR", "4RD": "4TH YEAR", "BE": "4TH YEAR",
        "5": "5TH YEAR", "5TH": "5TH YEAR", "FIFTH": "5TH YEAR", "5TH YEAR": "5TH YEAR",
        "PASS": "GRADUATED", "ALUMNI": "GRADUATED", "PASSED OUT": "GRADUATED", "GRADUATED": "GRADUATED", "PASSED": "GRADUATED", "GRAD": "GRADUATED"
    };

    // Try mapping the full string first
    if (map[val]) return map[val];

    // Fallback: try mapping just the first word (handles "2nd Yr", "2 Year" etc)
    const firstWord = val.split(' ')[0];
    if (map[firstWord]) return map[firstWord];

    return val;
};

export default {
    normalizeInstitute,
    normalizeYear
};
