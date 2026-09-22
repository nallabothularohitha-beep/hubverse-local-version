import { COLLEGES } from "../data/colleges";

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

export const getShortInstitute = (inst) => {
    if (!inst) return "Global";
    const raw = String(inst).trim();
    if (!raw || raw.toUpperCase() === "GLOBAL" || raw.toUpperCase() === "ALL" || raw === "—" || raw === "N/A") return "Global";

    // 1. Direct parentheses extract: "Vasavi College of Engineering (VCE)" -> "VCE"
    const parenMatch = raw.match(/\(([^)]+)\)/);
    if (parenMatch && parenMatch[1].trim().length <= 10) {
        return parenMatch[1].trim().toUpperCase();
    }

    // 2. Normalize and check against master COLLEGES list
    const norm = normalizeInstitute(raw);
    
    // Quick keyword overrides for very common colleges
    if (norm.includes("VNR") || norm.includes("VIGNANA JYOTHI") || norm.includes("VIGNANAJYOTHI")) return "VNR VJIET";
    if (norm.includes("CHAITANYA BHARATHI") || norm.includes("CBIT")) return "CBIT";
    if (norm.includes("VASAVI") || norm.includes("VCE")) return "VCE";
    if (norm.includes("GOKARAJU") || norm.includes("GRIET")) return "GRIET";
    if (norm.includes("MAHATMA GANDHI") || norm.includes("MGIT")) return "MGIT";
    if (norm.includes("B V RAJU") || norm.includes("BV RAJU") || norm.includes("BVRIT")) return "BVRIT";
    if (norm.includes("CVR")) return "CVR";
    if (norm.includes("KESHAV MEMORIAL") || norm.includes("KMIT")) return "KMIT";
    if (norm.includes("SREENIDHI") || norm.includes("SNIST")) return "SNIST";
    if (norm.includes("VARDHAMAN")) return "VARDHAMAN";
    if (norm.includes("MALLA REDDY") && norm.includes("TECHNOLOGY")) return "MRCET";
    if (norm.includes("MALLA REDDY")) return "MREC";
    if (norm.includes("CMR") && norm.includes("TECHNICAL")) return "CMRTC";
    if (norm.includes("CMR") && norm.includes("INSTITUTE")) return "CMRIT";
    if (norm.includes("CMR")) return "CMRCET";
    if (norm.includes("AERONAUTICAL") || norm.includes("IARE")) return "IARE";
    if (norm.includes("OSMANIA") || norm.includes("OU")) return "OU";
    if (norm.includes("JAWAHARLAL NEHRU") || norm.includes("JNTUH")) return "JNTUH";

    if (Array.isArray(COLLEGES)) {
        const found = COLLEGES.find(c => {
            const cNorm = normalizeInstitute(c.name);
            return cNorm === norm || c.code === norm || c.short?.toUpperCase() === norm;
        });
        if (found && found.short) return found.short;
    }

    // 3. If already short (<= 12 chars), return as is
    if (raw.length <= 12) return raw.toUpperCase();

    // 4. Initialism fallback if long
    const words = raw.replace(/[^a-zA-Z\s]/g, "").split(/\s+/).filter(w => !["AND", "OF", "&", "IN", "THE", "FOR", "TO"].includes(w.toUpperCase()));
    if (words.length > 1) {
        return words.map(w => w[0]).join("").toUpperCase();
    }

    return raw;
};

export const getShortBranch = (branch) => {
    if (!branch || branch === "—" || branch === "N/A") return "—";
    const str = String(branch).trim();
    if (!str || str === "—" || str === "N/A") return "—";

    // 1. If it has parentheses like (CSE), extract CSE (or first valid abbreviation)
    const parenMatch = str.match(/\(([^)]+)\)/);
    if (parenMatch) {
        const inside = parenMatch[1].trim();
        const parts = inside.split(/[\/\,\&]/).map(p => p.trim()).filter(Boolean);
        if (parts.length > 0 && parts[0].length <= 10) {
            return parts[0].toUpperCase();
        }
        if (inside.length <= 10) return inside.toUpperCase();
    }

    const lower = str.toLowerCase();
    // Computer Science branches
    if ((lower.includes("ai") && lower.includes("ml")) || (lower.includes("artificial intelligence") && lower.includes("machine learning"))) return "AIML";
    if (lower.includes("ai") || lower.includes("artificial intelligence")) return "AIML";
    if (lower.includes("data science") || lower.includes("csd")) return "CSD";
    if (lower.includes("cyber") || lower.includes("security") || lower.includes("csg") || lower.includes("csc")) return "CSG";
    if (lower.includes("iot") || lower.includes("internet of things")) return "CS-IOT";
    if (lower.includes("computer science") || lower.includes("cse")) return "CSE";
    if (lower.includes("information technology") || lower === "it") return "IT";

    // Core branches
    if (lower.includes("electronics") && lower.includes("communication")) return "ECE";
    if (lower.includes("electrical") && lower.includes("electronics")) return "EEE";
    if (lower.includes("electrical") || lower.includes("eee")) return "EEE";
    if (lower.includes("electronics") || lower.includes("ece")) return "ECE";
    if (lower.includes("mechanical") || lower.includes("mech")) return "ME";
    if (lower.includes("civil") || lower.includes("ce")) return "CE";
    if (lower.includes("chemical")) return "CHEM";
    if (lower.includes("biotechnology") || lower.includes("biotech")) return "BT";
    if (lower.includes("aeronautical") || lower.includes("aerospace")) return "AERO";
    if (lower.includes("automobile") || lower.includes("automotive")) return "AUTO";
    if (lower.includes("mining")) return "MINING";
    if (lower.includes("metallurgy") || lower.includes("metallurgical")) return "MME";
    if (lower.includes("pharmacy") || lower.includes("pharm")) return "B.PHARM";
    if (lower.includes("business") || lower.includes("management") || lower.includes("mba")) return "MBA";
    if (lower.includes("computer applications") || lower.includes("mca")) return "MCA";

    // If it's already short (<= 8 chars)
    if (str.length <= 8) return str.toUpperCase();

    // Default initials
    const words = str.replace(/[^a-zA-Z\s]/g, "").split(/\s+/).filter(w => !["AND", "OF", "&", "IN", "THE"].includes(w.toUpperCase()));
    if (words.length > 1) {
        return words.map(w => w[0]).join("").toUpperCase();
    }

    return str;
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
    getShortInstitute,
    getShortBranch,
    normalizeYear
};
