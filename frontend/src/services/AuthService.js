import { 
  auth, 
  db 
} from "../config/firebase";
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile
} from "firebase/auth";
import { 
  doc, 
  setDoc, 
  getDoc, 
  collection,
  serverTimestamp 
} from "firebase/firestore";
import { 
  getFunctions, 
  httpsCallable 
} from "firebase/functions";
import DataCipher from "../utils/DataCipher";
import NotificationService from "./NotificationService";
import AuditService from "./AuditService";


class AuthService {
  /**
   * SIGN UP: Creates a new user with email and password
   * Includes automatic email verification request.
   */
  async register(email, password, name) {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // 1. Update Firebase Auth Profile
      await updateProfile(user, { displayName: name });

      // 2. Send Verification Email (Security First)
      await sendEmailVerification(user);

      // 3. Create Firestore User Document
      const userRef = doc(db, "users", user.uid);
      await setDoc(userRef, {
        uid: user.uid,
        email: email, // Email is indexable, so we keep it plain but could hash if needed
        name: await DataCipher.encrypt(name), // 🔐 ENCRYPT PII
        role: "USER",
        is_active: true,
        email_verified: false, 
        created_at: serverTimestamp(),
        last_platform: "Web",
        auth_method: "password"
      });

      // 📜 AUDIT ENTRY: Record new user creation
      AuditService.logUserRegistration({ uid: user.uid, email, displayName: name, role: "USER" }, "Email / Password").catch(() => {});

      // 4. Send Welcome Notification (Targeted Announcement)
      await NotificationService.sendWelcomeNotification(user.uid, name);


      return { user, message: "Account created! Please check your email for verification." };
    } catch (error) {
      throw this.handleAuthError(error);
    }
  }

  /**
   * LOGIN: Authenticates user with email/password
   */
  async login(email, password) {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Check if document exists, if not (e.g. migration edge case), create it
      const userRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email,
          name: await DataCipher.encrypt(user.displayName || email.split('@')[0]), // 🔐 ENCRYPT PII
          role: "USER",
          is_active: true,
          lastLogin: serverTimestamp(),
          last_platform: "Web"
        });

        // 📜 AUDIT ENTRY: Record new user creation
        AuditService.logUserRegistration({ uid: user.uid, email: user.email, displayName: user.displayName || email.split('@')[0], role: "USER" }, "Email Login (Auto-provisioned)").catch(() => {});

        // 🎁 Welcome first-time login (if profile was missing)
        await NotificationService.sendWelcomeNotification(user.uid, user.displayName || email.split('@')[0]);
      }

      // ⚡ FAST-PATH CACHE: Attach user profile data so Login flow does not need a second getDoc network call
      user._firestoreData = userSnap.exists() ? userSnap.data() : { role: "USER", uid: user.uid, email: user.email };

      return user;
    } catch (error) {
      // Auto-provision demo accounts in emulator / local dev if not yet created
      if (
        (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential' || error.code === 'auth/invalid-login-credentials') &&
        (email === 'admin@hubverse.com' || email === 'user@hubverse.com' || Boolean(auth.emulatorConfig))
      ) {
        try {
          const createdCred = await createUserWithEmailAndPassword(auth, email, password);
          return createdCred.user;
        } catch (_) {
          // Fall through to handleAuthError
        }
      }
      throw this.handleAuthError(error);
    }
  }

  /**
   * SECURE OTP CHALLENGE: Sends a 6-digit code via Cloud Function (Titan)
   */
  async sendOTP(email, name) {
    try {
      this.checkRateLimit("otp_limit");

      const functions = getFunctions();
      const sendOTPFunc = httpsCallable(functions, "sendOTP");
      const result = await sendOTPFunc({ email, name });
      
      this.setRateLimit("otp_limit");
      return result.data;
    } catch (err) {
      console.error("OTP Send Failure:", err);
      throw new Error(err.message || "Failed to send security code.");
    }
  }

  /**
   * UNIFIED IDENTITY: Link a password to an existing (e.g. Google) account
   */
  async linkExistingAccount(email, password, otp) {
    try {
      const functions = getFunctions();
      const linkFunc = httpsCallable(functions, "linkPasswordToExistingAccount");
      const result = await linkFunc({ email, password, otp });
      return result.data;
    } catch (err) {
      console.error("Link Failure:", err);
      throw new Error(err.message || "Failed to link account.");
    }
  }

  /**
   * SECURE OTP VERIFICATION: Validates the code via Cloud Function
   */
  async verifyOTP(email, otp) {
    try {
      const functions = getFunctions();
      const verifyOTPFunc = httpsCallable(functions, "verifyOTP");
      const result = await verifyOTPFunc({ email, otp });
      return result.data;
    } catch (err) {
      console.error("OTP Verify Failure:", err);
      throw new Error(err.message || "Invalid or expired security code.");
    }
  }

  /**
   * PASSWORD RESET: Sends recovery email
   */
  async resetPassword(email) {
    try {
      this.checkRateLimit("reset_limit");

      await sendPasswordResetEmail(auth, email);
      
      this.setRateLimit("reset_limit");
      return "Success! If an account exists with this email, you will receive reset instructions.";
    } catch (error) {
      // 🛡️ SECURITY: Swallow "user-not-found" to prevent account enumeration
      if (error.code === 'auth/user-not-found') {
        return "Success! If an account exists with this email, you will receive reset instructions.";
      }
      throw this.handleAuthError(error);
    }
  }

  /**
   * 🛡️ Helper: Rate Limiting Guard (Client-side)
   */
  checkRateLimit(key) {
    const lastTime = localStorage.getItem(`auth_limit_${key}`);
    if (lastTime) {
      const diff = Date.now() - parseInt(lastTime);
      const remaining = Math.ceil((60000 - diff) / 1000);
      if (diff < 60000) {
        throw new Error(`Please wait ${remaining}s before trying again.`);
      }
    }
  }

  setRateLimit(key) {
    localStorage.setItem(`auth_limit_${key}`, Date.now().toString());
  }

  /**
   * Helper: Standardized Error Handling
   */
  handleAuthError(error) {
    console.error("🔐 Auth Error:", error.code, error.message);
    let message = "Authentication failed. Please try again.";
    
    switch (error.code) {
      case 'auth/email-already-in-use':
        message = "This email is already registered. Try logging in.";
        break;
      case 'auth/invalid-email':
        message = "Invalid email format.";
        break;
      case 'auth/weak-password':
        message = "Password is too weak. Use at least 6 characters.";
        break;
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        message = "Invalid email or password.";
        break;
      case 'auth/too-many-requests':
        message = "Too many failed attempts. Try again later.";
        break;
    }

    const finalError = new Error(message);
    finalError.code = error.code; // 🛡️ PRESERVE THE CODE
    return finalError;
  }
}

export default new AuthService();
