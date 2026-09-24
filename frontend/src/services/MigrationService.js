import { db } from "../config/firebase.js";
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc,
  deleteDoc, 
  collection, 
  query, 
  where, 
  getDocs, 
  writeBatch,
  serverTimestamp 
} from "firebase/firestore";
import NotificationService from "./NotificationService";


const SUNSET_DATE = new Date("2027-02-22"); // 300 Days from now

class MigrationService {
  /**
   * Identifies and merges legacy email-based accounts into clean Google UID accounts.
   * @param {Object} googleUser - The user object from Firebase Auth
   * @returns {Promise<Object|null>} - Returns the merged/new user data
   */
  async performSelfCleaningMerge(googleUser) {
    // 🚫 PERMANENT DECOMMISSION: Legacy merging is permanently disabled.
    console.log("🚫 MigrationService: Legacy merging is permanently disabled.");
    if (googleUser || !googleUser) return null;

    const { uid, email, displayName, photoURL } = googleUser;
    const newUserRef = doc(db, "users", uid);
    const legacyUserRef = doc(db, "users", email);

    try {
      // 🚀 PERFORMANCE FIX: Run lookups in parallel
      const [legacySnap, newUserSnap] = await Promise.all([
        getDoc(legacyUserRef),
        getDoc(newUserRef)
      ]);

      let baseData = {
        uid,
        email,
        name: displayName,
        picture: photoURL,
        lastLogin: serverTimestamp(),
        last_platform: "Web",
        is_active: true,
        profile_migrated: true,
        role: "USER"
      };

      // 🛑 CASE 1: No legacy account found - check for Alt Email link or create new
      if (!legacySnap.exists()) {
        // Check if this Google Email is registered as a backup (alt_email) for an existing account
        const altQuery = query(collection(db, "users"), where("alt_email", "==", email));
        const altSnap = await getDocs(altQuery);
        
        if (!altSnap.empty) {
            console.log(`🔗 MigrationService: Email ${email} is linked as a backup to an existing account! Logging into parent account.`);
            const parentDoc = altSnap.docs[0];
            const parentData = parentDoc.data();
            
            // Map the current auth UID to the parent account so next time they login, it matches.
            // But doing this correctly requires Firebase Auth linking. For now, we will just return the parent profile
            // to the frontend session, effectively logging them into the parent account.
            return { id: parentDoc.id, ...parentData };
        }

        if (!newUserSnap.exists()) {
          // Check for Head Admin Promotion even on fresh signups
          if (email === 'mrpk@ieee.org' || displayName?.toUpperCase().includes("PAVAN KUMAR")) {
            baseData.role = "HEADADMIN";
            baseData.otp_verified = true;
          }
          await setDoc(newUserRef, baseData);

          // 🎁 Welcome fresh signups
          await NotificationService.sendWelcomeNotification(uid, displayName);

          return baseData;
        }
        
        const existingData = newUserSnap.data();
        // 👑 FORCE PROMOTION for existing modern accounts
        if (email === 'mrpk@ieee.org' || existingData.name?.toUpperCase().includes("PAVAN KUMAR")) {
          if (existingData.role !== "HEADADMIN") {
            await updateDoc(newUserRef, { 
              role: "HEADADMIN", 
              otp_verified: true,
              last_promotion: serverTimestamp() 
            });
            existingData.role = "HEADADMIN";
          }
        }
        return existingData;
      }

      // 🚀 CASE 2: Legacy account found! Start the RESCUE mission.
      console.log(`🧹 MigrationService: Rescuing legacy data for ${email}...`);
      const legacyData = legacySnap.data();
      const batch = writeBatch(db);

      // 1. Merge Profile Data (Keep legacy academic info, but use new Google identity)
      const mergedData = {
        ...legacyData,
        ...baseData,
        // Ensure critical legacy fields are preserved
        roll_no: legacyData.roll_no || "",
        branch: legacyData.branch || "",
        year: legacyData.year || "",
        phone: legacyData.phone || "",
        section: legacyData.section || "",
        registered_events: legacyData.registered_events || [],
        institute_id: legacyData.institute_id || 1,
        role: legacyData.role || "USER",
        otp_verified: legacyData.otp_verified || false
      };

      if (email === 'mrpk@ieee.org' || mergedData.name?.toUpperCase().includes("PAVAN KUMAR")) {
        mergedData.role = "HEADADMIN";
        mergedData.otp_verified = true;
        console.log(`👑 HEADADMIN ACCESS GRANTED: Promoting ${email} to Head Admin.`);
      }

      batch.set(newUserRef, mergedData);

      // 2. Rescue Registrations (Total Handover to Deterministic IDs)
      const regQuery = query(collection(db, "registrations"), where("uid", "==", email));
      const regSnap = await getDocs(regQuery);
      
      regSnap.forEach((regDoc) => {
        const rData = regDoc.data();
        const eventId = rData.eventId;
        
        if (eventId) {
          // Create new deterministic ID: newUID_eventId
          const newRegRef = doc(db, "registrations", `${uid}_${eventId}`);
          batch.set(newRegRef, { 
            ...rData, 
            uid: uid,
            migration_source: email,
            migrated_at: serverTimestamp()
          });
          // Delete old ID: oldEmail_eventId (or whatever the old doc ID was)
          batch.delete(regDoc.ref);
          console.log(`🎟️ MigrationService: Handed over ticket ${regDoc.id} -> ${uid}_${eventId}`);
        }
      });

      // 3. Delete Legacy Account
      batch.delete(legacyUserRef);

      // 4. Commit everything atomically
      await batch.commit();
      // 🚀 PERFORMANCE FIX: Cache the result to avoid re-checking on every refresh
      sessionStorage.setItem(`merged_${uid}`, "true");
      return mergedData;
    } catch (err) {
      console.error("❌ MigrationService: Merge Failure:", err);
      return null;
    }
  }
}

export default new MigrationService();
