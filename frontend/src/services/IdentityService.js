import api from './api';

const CACHE_KEY_PREFIX = "inst_config_v5_";
const CACHE_DURATION = 24 * 60 * 60 * 1000;

const FALLBACK_CONFIGS = {
  "1": {
    name: "JNTUH Master Configuration (Fallback)",
    patterns: {
      student_id: "^(\\d{2})",
      branch_extractor: "^\\d{2}[A-Z\\d]{4}([A-Z\\d]{2})",
      lateral_entry_marker: "075A"
    },
    join_year_offset: 2000,
    max_study_years: 4,
    labels: { alumni: "Alumni" },
    branch_mapping: {
      "01": "Civil Engineering (CE)",
      "02": "Electrical & Electronics Engineering (EEE)",
      "03": "Mechanical Engineering (ME)",
      "04": "Electronics & Communication Engineering (ECE)",
      "05": "Computer Science Engineering (CSE)",
      "12": "Information Technology (IT)",
      "66": "Data Science (CSD)",
      "67": "Artificial Intelligence & Machine Learning (AIML / CSM)",
      "69": "Information Security (CSG)"
    }
  },
  "2": {
    name: "OU Master Configuration (Fallback)",
    patterns: {
      student_id: "^(\\d{4})",
      year_extractor: "^\\d{4}(\\d{2})",
      branch_extractor: "^\\d{6}(\\d{3})",
      lateral_entry_marker: "9"
    },
    join_year_offset: 2000,
    max_study_years: 4,
    labels: { alumni: "Alumni" },
    branch_mapping: {
      "732": "Civil Engineering (CE)",
      "733": "Computer Science Engineering (CSE)",
      "734": "Electrical & Electronics Engineering (EEE)",
      "735": "Electronics & Communication Engineering (ECE)",
      "736": "Mechanical Engineering (ME)",
      "737": "Information Technology (IT)",
      "802": "Chemical Engineering"
    }
  }
};

class IdentityService {
  constructor() {
    this.memo = new Map();
  }

  async getInstituteConfig(instituteId = "1") {
    let safeId = String(instituteId || "1").trim();
    if (!safeId || safeId === "undefined" || safeId === "null" || safeId === "Other") {
      safeId = "1";
    }

    if (this.memo.has(`config_${safeId}`)) return this.memo.get(`config_${safeId}`);

    const fallback = FALLBACK_CONFIGS[safeId] || FALLBACK_CONFIGS["1"];
    this.memo.set(`config_${safeId}`, fallback);
    return fallback;
  }

  async getDetails(rollNo, instituteId = "1") {
    if (!rollNo) return { branch: "N/A", year: "N/A" };

    const roll = rollNo.toString().split('@')[0].toUpperCase().trim();
    const memoKey = `details_${instituteId}_${roll}`;

    if (this.memo.has(memoKey)) return this.memo.get(memoKey);

    let finalId = instituteId;
    if (finalId === "1") {
      if (roll.startsWith("16")) finalId = "2";
      else if (roll.match(/^\d{2}[A-Z\d]{4}/)) finalId = "1";
    }

    const config = await this.getInstituteConfig(finalId);
    if (!config) return { branch: "N/A", year: "N/A" };

    const now = new Date();
    const baseAcadYear = now.getMonth() < 4 ? now.getFullYear() - 1 : now.getFullYear();

    if (!config._yearRegex) {
      config._yearRegex = config.patterns?.year_extractor 
        ? new RegExp(config.patterns.year_extractor, "i")
        : /^(\d{2})/;
    }
    if (!config._branchRegex) {
      config._branchRegex = config.patterns?.branch_extractor 
        ? new RegExp(config.patterns.branch_extractor, "i")
        : /^\d{2}[A-Z\d]{4}([A-Z\d]{2})/i;
    }

    let year = "N/A";
    const yearMatch = roll.match(config._yearRegex);

    if (yearMatch && yearMatch[1]) {
      const joinYearShort = parseInt(yearMatch[1]);
      const joinYear = (config.join_year_offset || 2000) + (joinYearShort % 100);
      const suffixMarker = config.patterns?.lateral_entry_marker || "075A";
      const isLateral = roll.includes(suffixMarker);

      const completed = baseAcadYear - joinYear;
      const studyYear = isLateral ? completed + 2 : completed + 1;

      if (studyYear >= 1 && studyYear <= (config.max_study_years || 4)) {
        const s = studyYear === 1 ? 'st' : studyYear === 2 ? 'nd' : studyYear === 3 ? 'rd' : 'th';
        year = `${studyYear}${s} Year`;
      } else if (studyYear > (config.max_study_years || 4)) {
        year = config.labels?.alumni || "Alumni";
      }
    }

    let branch = "N/A";
    const branchMatch = roll.match(config._branchRegex);

    if (branchMatch && branchMatch[1]) {
      const code = branchMatch[1];
      branch = config.branch_mapping?.[code] || "N/A";
    }

    const result = { branch, year };
    this.memo.set(memoKey, result);
    return result;
  }

  async getDetailsBatch(users = []) {
    if (!users || users.length === 0) return [];
    return Promise.all(users.map(async (u) => {
      const roll = u.roll_no || u.id;
      const instId = u.institute_id || 1;
      const identity = await this.getDetails(roll, instId);
      return { ...u, branch: identity.branch, year: identity.year };
    }));
  }

  async verifyUserStatus(uid) {
    if (!uid) throw new Error("Authentication required.");
    try {
      const user = await api.get('/auth/me');
      if (!user) throw new Error("User profile not found.");
      if (user.banned || user.is_active === 0) {
        throw new Error("Your account has been suspended. Please contact support.");
      }
      return user;
    } catch (error) {
      console.error("Status Verification Failed:", error);
      throw error;
    }
  }
}

export default new IdentityService();
