/**
 * audienceValidation.js
 * Frontend helper to validate audience restrictions: VNR VJIET only, Department check, and Academic Year check.
 */
import { db, auth } from '../config/firebase';
import { doc, getDoc } from 'firebase/firestore';

export const matchesDepartment = (userBranch, allowedDepartments) => {
  if (!allowedDepartments || !Array.isArray(allowedDepartments) || allowedDepartments.length === 0) {
    return true; // No departments selected -> All allowed
  }
  if (!userBranch || typeof userBranch !== 'string') {
    return false;
  }
  const branchUpper = userBranch.toUpperCase().trim();
  const branchClean = branchUpper.replace(/[^A-Z0-9]/g, ' ');
  const branchTokens = branchClean.split(/\s+/).filter(Boolean);

  const deptSynonyms = {
    'CSE': ['CSE', 'CS', 'COMPUTER SCIENCE', 'COMP SCIENCE', 'COMPUTER SCIENCE ENGINEERING', 'COMPUTER SCIENCE AND ENGINEERING'],
    'IT': ['IT', 'INFORMATION TECHNOLOGY', 'INFO TECH'],
    'ECE': ['ECE', 'ELECTRONICS & COMMUNICATION', 'ELECTRONICS AND COMMUNICATION', 'ELECTRONICS COMMUNICATION'],
    'EEE': ['EEE', 'ELECTRICAL & ELECTRONICS', 'ELECTRICAL AND ELECTRONICS', 'ELECTRICAL ELECTRONICS'],
    'MECH': ['MECH', 'ME', 'MECHANICAL', 'MECHANICAL ENGINEERING'],
    'CIVIL': ['CIVIL', 'CE', 'CIVIL ENGINEERING'],
    'AIML': ['AIML', 'CSM', 'AI ML', 'ARTIFICIAL INTELLIGENCE MACHINE LEARNING', 'ARTIFICIAL INTELLIGENCE & MACHINE LEARNING', 'MACHINE LEARNING'],
    'CSM': ['CSM', 'AIML', 'AI ML', 'ARTIFICIAL INTELLIGENCE MACHINE LEARNING', 'ARTIFICIAL INTELLIGENCE & MACHINE LEARNING', 'MACHINE LEARNING'],
    'AIDS': ['AIDS', 'AI DS', 'ARTIFICIAL INTELLIGENCE DATA SCIENCE', 'ARTIFICIAL INTELLIGENCE & DATA SCIENCE'],
    'CSD': ['CSD', 'DATA SCIENCE', 'COMPUTER SCIENCE DATA SCIENCE'],
    'CSBS': ['CSBS', 'COMPUTER SCIENCE BUSINESS SYSTEMS', 'COMPUTER SCIENCE & BUSINESS SYSTEMS', 'BUSINESS SYSTEMS'],
    'CSC': ['CSC', 'CYBER', 'CYBER SECURITY', 'CYBERSECURITY'],
    'CSG': ['CSG', 'INFORMATION SECURITY', 'INFO SEC'],
    'CSO': ['CSO', 'IOT', 'INTERNET OF THINGS', 'OPERATIONS'],
    'RAI': ['RAI', 'ROBOTICS', 'ROBOTICS AI', 'ROBOTICS & AI'],
    'AE': ['AE', 'AUTOMOBILE', 'AUTOMOBILE ENGINEERING', 'AUTO'],
    'EIE': ['EIE', 'ELECTRONICS INSTRUMENTATION', 'ELECTRONICS & INSTRUMENTATION', 'INSTRUMENTATION'],
    'BIO-TECH': ['BIO TECH', 'BIOTECH', 'BIOTECHNOLOGY', 'BIO TECHNOLOGY', 'BIO'],
    'BIOTECH': ['BIO TECH', 'BIOTECH', 'BIOTECHNOLOGY', 'BIO TECHNOLOGY', 'BIO'],
    'CHEM': ['CHEM', 'CHEMICAL', 'CHEMICAL ENGINEERING'],
    'AERO': ['AERO', 'AEROSPACE', 'AERONAUTICAL', 'AEROSPACE ENGINEERING'],
    'MBA': ['MBA', 'BBA', 'MNA', 'MANAGEMENT', 'BUSINESS ADMINISTRATION'],
    'MNA': ['MBA', 'BBA', 'MNA', 'MANAGEMENT']
  };

  for (const dept of allowedDepartments) {
    if (!dept || typeof dept !== 'string') continue;
    const deptUpper = dept.toUpperCase().trim();
    
    // Direct matches
    if (branchUpper === deptUpper) return true;
    if (branchUpper.includes(`(${deptUpper})`)) return true;
    if (branchTokens.includes(deptUpper)) return true;

    // Synonym & full phrase matching
    const synonyms = deptSynonyms[deptUpper] || [];
    for (const syn of synonyms) {
      if (branchUpper.includes(syn) || branchClean.includes(syn) || branchTokens.includes(syn)) {
        return true;
      }
    }
  }
  return false;
};

export const matchesYear = (userYear, allowedYears) => {
  if (!allowedYears || !Array.isArray(allowedYears) || allowedYears.length === 0) {
    return true; // No years selected -> All allowed
  }
  if (!userYear || typeof userYear !== 'string') {
    return false;
  }
  const yearUpper = userYear.toUpperCase().trim();
  const getYearNum = (str) => {
    const match = String(str).match(/[1-4]/);
    return match ? match[0] : str.toUpperCase().trim();
  };
  const userNum = getYearNum(yearUpper);

  for (const yr of allowedYears) {
    if (!yr || typeof yr !== 'string') continue;
    const yrUpper = yr.toUpperCase().trim();
    if (yearUpper === yrUpper) return true;
    if (getYearNum(yrUpper) === userNum) return true;
  }
  return false;
};

export const validateAudienceEligibility = (userProfile, eventData) => {
  if (!eventData) return { eligible: true };
  if (!userProfile) {
    return { 
      eligible: false, 
      reason: "Please log in and complete your profile to check eligibility." 
    };
  }

  // Admin / Host bypass: Hosts and admins can always access and test their own events
  const role = (userProfile.role || '').toLowerCase();
  const isPrivileged = role === 'admin' || role === 'superadmin' || role === 'master' || role === 'headadmin';
  const isEventHost = eventData.hostUid && userProfile.uid && eventData.hostUid === userProfile.uid;
  if (isPrivileged || isEventHost) {
    return { eligible: true };
  }

  // 1. VNRVJIET Only restriction check
  const isVnrRestricted = eventData.vnrOnly === true || eventData.restrictedToCollege === true;
  if (isVnrRestricted) {
    const inst = (userProfile.institute || userProfile.institute_name || userProfile.university || userProfile.college || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const isVnr = inst.includes("VNR") || inst.includes("VIGNANAJYOTHI") || inst === "07" || inst === "VNRVJIET";
    if (!isVnr) {
      return {
        eligible: false,
        reason: "This event is restricted to verified VNR VJIET students only."
      };
    }
  }

  // 2. Department restriction check (only check if event is restricted to college/departments)
  const allowedDepts = eventData.allowedDepartments || eventData.selectedDepartments || [];
  if (isVnrRestricted && Array.isArray(allowedDepts) && allowedDepts.length > 0) {
    const userBranch = userProfile.branch || userProfile.department || "";
    if (!matchesDepartment(userBranch, allowedDepts)) {
      return {
        eligible: false,
        reason: "This event is not available for your department."
      };
    }
  }

  // 3. Year restriction check (only check if event is restricted to college/years)
  const allowedYrs = eventData.allowedYears || eventData.selectedYears || [];
  if (isVnrRestricted && Array.isArray(allowedYrs) && allowedYrs.length > 0) {
    const userYear = userProfile.year || userProfile.academic_year || "";
    if (!matchesYear(userYear, allowedYrs)) {
      return {
        eligible: false,
        reason: "This event is not available for your academic year."
      };
    }
  }

  return { eligible: true };
};

export const isEventVisibleToUser = (event, userProfile) => {
  if (!event) return false;
  // Host or admin can always see their event
  if (userProfile && (event.hostUid === userProfile.uid || userProfile.role === 'admin' || userProfile.role === 'master')) {
    return true;
  }
  const isVnrRestricted = event.vnrOnly === true || event.restrictedToCollege === true;
  if (!isVnrRestricted) {
    return true; // Public event visible to everyone
  }
  // If restricted to VNR VJIET:
  if (!userProfile) {
    return false; // Not logged in -> cannot verify college -> hidden
  }
  const inst = (userProfile.institute || userProfile.institute_name || userProfile.university || userProfile.college || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const isVnr = inst.includes("VNR") || inst.includes("VIGNANAJYOTHI") || inst === "07" || inst === "VNRVJIET";
  return isVnr;
};

let _cachedProfile = null;
let _cachedRawUser = null;

export const clearProfileFilterCache = () => {
  _cachedProfile = null;
  _cachedRawUser = null;
};

export const getCachedUserProfileSync = () => {
  try {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) {
      _cachedProfile = null;
      _cachedRawUser = null;
      return null;
    }
    if (_cachedProfile && _cachedRawUser === storedUser) {
      return _cachedProfile;
    }
    _cachedProfile = JSON.parse(storedUser);
    _cachedRawUser = storedUser;
    return _cachedProfile;
  } catch {
    return null;
  }
};

export const getUserProfileForFiltering = async () => {
  // ⚡ FAST-PATH FOR USERS: Return memory/localStorage profile instantly without blocking on network getDoc
  const localProfile = getCachedUserProfileSync();
  if (localProfile) {
    return localProfile;
  }

  let userProfile = null;
  try {
    const currentUser = auth?.currentUser;
    if (currentUser) {
      const uid = currentUser.uid;
      if (uid) {
        try {
          const userDoc = await getDoc(doc(db, "users", uid));
          if (userDoc.exists()) {
            userProfile = { ...userDoc.data(), uid };
            _cachedProfile = userProfile;
            _cachedProfileTime = Date.now();
          }
        } catch (innerErr) {
          // Fallback to storedUser if offline/network error
        }
      }
    }
  } catch (e) {
    console.warn("Failed to retrieve user profile for filtering:", e);
  }
  return userProfile;
};
