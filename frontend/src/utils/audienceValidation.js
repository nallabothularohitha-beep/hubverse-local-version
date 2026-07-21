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
  const branchTokens = branchUpper.split(/[^A-Z0-9]+/).filter(Boolean);

  for (const dept of allowedDepartments) {
    if (!dept || typeof dept !== 'string') continue;
    const deptUpper = dept.toUpperCase().trim();
    if (branchUpper === deptUpper) return true;
    if (branchUpper.includes(`(${deptUpper})`)) return true;
    if (branchTokens.includes(deptUpper)) return true;
    if (deptUpper === 'MECH' && (branchTokens.includes('ME') || branchTokens.includes('MECHANICAL'))) return true;
    if (deptUpper === 'CIVIL' && (branchTokens.includes('CE') || branchTokens.includes('CIVIL'))) return true;
    if (deptUpper === 'BIO-TECH' && (branchUpper.includes('BIO') || branchTokens.includes('BIOTECHNOLOGY'))) return true;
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

export const getUserProfileForFiltering = async () => {
  let userProfile = null;
  try {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      userProfile = JSON.parse(storedUser);
    }
    const currentUser = auth?.currentUser;
    if (currentUser) {
      const uid = currentUser.uid || (userProfile && (userProfile.uid || userProfile.id));
      if (uid) {
        try {
          const userDoc = await getDoc(doc(db, "users", uid));
          if (userDoc.exists()) {
            userProfile = { ...(userProfile || {}), ...userDoc.data(), uid };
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
