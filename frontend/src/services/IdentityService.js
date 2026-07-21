import { db, auth, functions } from "../config/firebase";
import { doc, getDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";

const CACHE_KEY_PREFIX = "inst_config_v5_"; // Optimized for Academic Shift v5
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 Hours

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
      student_id: "^(\\d{4})", // College Code (e.g., 1601)
      year_extractor: "^\\d{4}(\\d{2})", // Admission Year (e.g., 22)
      branch_extractor: "^\\d{6}(\\d{3})", // Branch Code (e.g., 733)
      lateral_entry_marker: "9" // OU often uses '9' in serial for lateral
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
    this.purgeOldCache();
  }

  /**
   * 🧹 MASTER FLUSH: Purge legacy cache versions to ensure a clean slate
   */
  purgeOldCache() {
    try {
      const keys = Object.keys(localStorage);
      keys.forEach(key => {
        // Purge anything from v1, v2, or v3
        if (key.includes("inst_config_v1") || 
            key.includes("inst_config_v2") || 
            key.includes("inst_config_v3") ||
            key.includes("identity_v1") ||
            key.includes("identity_v2") ||
            key.includes("identity_v3")) {
          localStorage.removeItem(key);
        }
      });
    } catch (e) {
      console.warn("Cache purge failed:", e);
    }
  }

  async getInstituteConfig(instituteId = "1") {
    // 🛡️ SANITIZATION: Force to string and handle non-existent IDs
    let safeId = String(instituteId || "1").trim();
    if (safeId === "undefined" || safeId === "null" || safeId === "Other" || safeId === "") {
      safeId = "1";
    }

    // 1. Memory Check
    if (this.memo.has(`config_${safeId}`)) return this.memo.get(`config_${safeId}`);

    // 2. LocalStorage Check (Economy Mode)
    const cached = localStorage.getItem(`${CACHE_KEY_PREFIX}${safeId}`);
    const cachedTime = localStorage.getItem(`${CACHE_KEY_PREFIX}${safeId}_time`);

    if (cached && cachedTime && (Date.now() - parseInt(cachedTime) < CACHE_DURATION)) {
      try {
        const data = JSON.parse(cached);
        this.memo.set(`config_${safeId}`, data);
        return data;
      } catch (e) {
        localStorage.removeItem(`${CACHE_KEY_PREFIX}${safeId}`);
      }
    }

    // 3. Network Fetch
    try {
      const docSnap = await getDoc(doc(db, "institutes", safeId));
      if (docSnap.exists()) {
        const data = docSnap.data();
        
        // 🛠️ SELF-HEALING: If DB has the old broken regex, fix it on the fly
        if (data.patterns?.branch_extractor?.includes("(?<=")) {
          data.patterns.branch_extractor = "^\\d{2}[A-Z\\d]{4}([A-Z\\d]{2})";
        }
        
        localStorage.setItem(`${CACHE_KEY_PREFIX}${safeId}`, JSON.stringify(data));
        localStorage.setItem(`${CACHE_KEY_PREFIX}${safeId}_time`, Date.now().toString());
        this.memo.set(`config_${safeId}`, data);
        return data;
      }
    } catch (error) {
      console.error(`Error fetching institute config for ${safeId}:`, error);
    }

    // 4. Fallback
    const fallback = FALLBACK_CONFIGS[safeId] || FALLBACK_CONFIGS["1"];
    if (fallback) {
      this.memo.set(`config_${safeId}`, fallback);
      return fallback;
    }

    return null;
  }

  async getDetails(rollNo, instituteId = "1") {
    if (!rollNo) return { branch: "N/A", year: "N/A" };

    const roll = rollNo.toString().split('@')[0].toUpperCase().trim();
    const memoKey = `details_${instituteId}_${roll}`;
    const CACHE_KEY = `identity_v5_${instituteId}_${roll}`;

    // 1. In-Memory Memo Layer (Fastest)
    if (this.memo.has(memoKey)) return this.memo.get(memoKey);

    // AUTO-CONFIG DETECTION (If default "1" is used)
    let finalId = instituteId;
    if (finalId === "1") {
      if (roll.startsWith("16")) finalId = "2"; // OU Format (1601...)
      else if (roll.match(/^\d{2}[A-Z\d]{4}/)) finalId = "1"; // JNTUH Format
    }

    const config = await this.getInstituteConfig(finalId);
    if (!config) return { branch: "N/A", year: "N/A" };

    const now = new Date();
    const CACHE_DURATION_INDIVIDUAL = 24 * 60 * 60 * 1000;

    // 2. Persistent Storage Layer (Economy Mode)
    const cachedData = localStorage.getItem(CACHE_KEY);
    const cachedTime = localStorage.getItem(`${CACHE_KEY}_time`);

    if (cachedData && cachedTime && (Date.now() - parseInt(cachedTime) < CACHE_DURATION_INDIVIDUAL)) {
      const parsed = JSON.parse(cachedData);
      // 🚀 CACHE BUST: If previous result was "N/A", ignore cache and re-calculate
      if (parsed.branch !== "N/A" && parsed.year !== "N/A") {
        this.memo.set(memoKey, parsed);
        return parsed;
      }
    }

    // 3. Calculation Engine (If cache miss)
    // 🎓 ACADEMIC SHIFT: 2023 is now 4th Year. 
    // We transition to the next academic cycle starting May (Month 4) to support early onboarding.
    const baseAcadYear = now.getMonth() < 4 ? now.getFullYear() - 1 : now.getFullYear();

    // REGEX CACHE (Performance Optimization: Don't re-create RegExp in loops)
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
    
    // Write back to layers
    localStorage.setItem(CACHE_KEY, JSON.stringify(result));
    localStorage.setItem(`${CACHE_KEY}_time`, Date.now().toString());
    this.memo.set(memoKey, result);

    return result;
  }

  /**
   * BATCH RESOLUTION (Economy Mode Turbo)
   * Resolves multiple identities in an optimized parallel pass
   */
  async getDetailsBatch(users = []) {
    if (!users || users.length === 0) return [];
    
    // Process all users concurrently
    return Promise.all(users.map(async (u) => {
      const roll = u.roll_no || u.id;
      const instId = u.institute_id || 1;
      const identity = await this.getDetails(roll, instId);
      return { ...u, branch: identity.branch, year: identity.year };
    }));
  }

  /**
   * 🛡️ STATUS GUARD: Verifies if user is active/not banned
   */
  async verifyUserStatus(uid) {
    if (!uid) throw new Error("Authentication required.");
    try {
      const userRef = doc(db, "users", uid);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) throw new Error("User profile not found.");
      
      const userData = userSnap.data();
      if (userData.is_active === false || userData.banned === true) {
        throw new Error("Your account has been suspended. Please contact support.");
      }
      return userData;
    } catch (error) {
      console.error("Status Verification Failed:", error);
      throw error;
    }
  }
}

export default new IdentityService();
