import { collection, addDoc, getDocs, query, orderBy, limit, serverTimestamp } from "firebase/firestore";
import { db } from "../config/firebase";

/**
 * 🛡️ AUDIT SERVICE
 * Centralized audit logging service that writes and reads security & operational audit trails.
 * Ensures compatibility across HeadAdmin Audit Ledger (security_audit) and SuperAdmin Console (audit_logs).
 */
class AuditService {
  /**
   * Record a new audit log entry across audit collections
   */
  async recordAuditLog({
    action = "SYSTEM_EVENT",
    actor = "System",
    target = "General",
    newRole = null,
    previousRole = null,
    details = "",
    severity = "INFO",
    status = "VERIFIED",
    college = ""
  }) {
    const timeString = new Date().toLocaleString();
    const detailsStr = typeof details === "string" ? details : JSON.stringify(details || {});

    const secPayload = {
      action,
      actor,
      target,
      targetName: target,
      newRole,
      previousRole,
      details: detailsStr,
      ip: "Web App",
      status,
      severity,
      college,
      timestamp: serverTimestamp(),
      time: timeString
    };

    const sysPayload = {
      action,
      details: detailsStr,
      college,
      performed_by: {
        name: actor,
        email: actor.includes("@") ? actor : ""
      },
      timestamp: serverTimestamp()
    };

    try {
      await Promise.allSettled([
        addDoc(collection(db, "security_audit"), secPayload),
        addDoc(collection(db, "audit_logs"), sysPayload)
      ]);
    } catch (err) {
      console.warn("🛡️ Audit log write non-fatal warning:", err);
    }
  }

  /**
   * Helper to log newly registered or created user
   */
  async logUserRegistration(user, authMethod = "Google Auth") {
    if (!user) return;
    const email = user.email || "";
    const name = user.displayName || user.name || email.split("@")[0] || "New User";
    const uid = user.uid || user.id || "";
    const role = (user.role || "user").toLowerCase();

    await this.recordAuditLog({
      action: "USER_REGISTERED",
      actor: `${name} (${email || uid})`,
      target: `${name} (${email || uid})`,
      newRole: role,
      details: `New user registered via ${authMethod}. UID: ${uid}`,
      severity: "INFO",
      status: "VERIFIED"
    });
  }

  /**
   * Fetch merged, normalized audit logs from Firestore with resilient index fallback
   */
  async fetchAuditLogs(limitCount = 100) {
    const rawLogs = [];

    // 1. Fetch security_audit
    try {
      let secSnap;
      try {
        secSnap = await getDocs(query(collection(db, "security_audit"), orderBy("timestamp", "desc"), limit(limitCount)));
      } catch (_) {
        secSnap = await getDocs(query(collection(db, "security_audit"), limit(limitCount)));
      }
      if (secSnap?.docs) {
        secSnap.docs.forEach((d) => {
          const data = d.data();
          rawLogs.push({
            id: d.id,
            ...data,
            timestampVal: data.timestamp?.seconds || Date.now() / 1000
          });
        });
      }
    } catch (err) {
      console.warn("Notice: security_audit query fallback:", err);
    }

    // 2. Fetch audit_logs
    try {
      let logSnap;
      try {
        logSnap = await getDocs(query(collection(db, "audit_logs"), orderBy("timestamp", "desc"), limit(limitCount)));
      } catch (_) {
        logSnap = await getDocs(query(collection(db, "audit_logs"), limit(limitCount)));
      }
      if (logSnap?.docs) {
        logSnap.docs.forEach((d) => {
          const data = d.data();
          // Avoid duplicate entries if doc ID matches
          if (!rawLogs.some((existing) => existing.id === d.id)) {
            const actorStr = data.performed_by?.name || data.performed_by?.email || "Admin";
            rawLogs.push({
              id: d.id,
              action: data.action || "SYSTEM_EVENT",
              actor: actorStr,
              target: typeof data.details === "string" ? data.details : JSON.stringify(data.details || {}),
              details: data.details,
              ip: "Web Console",
              status: "VERIFIED",
              severity: "INFO",
              time: data.timestamp?.seconds ? new Date(data.timestamp.seconds * 1000).toLocaleString() : "Recent",
              timestamp: data.timestamp,
              timestampVal: data.timestamp?.seconds || Date.now() / 1000
            });
          }
        });
      }
    } catch (err) {
      console.warn("Notice: audit_logs query fallback:", err);
    }

    // 3. Deduplicate and sort descending by timestampVal
    const uniqueMap = new Map();
    rawLogs.forEach((item) => {
      const key = `${item.action}_${item.actor}_${item.time}_${item.target}`;
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, item);
      }
    });

    return Array.from(uniqueMap.values()).sort((a, b) => b.timestampVal - a.timestampVal);
  }
}

export default new AuditService();
