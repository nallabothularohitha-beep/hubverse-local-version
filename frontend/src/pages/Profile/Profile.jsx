import { useState, useEffect } from "react";
import "./Profile.css";
import SEO from "../../components/Security/SEO";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { db, auth } from "../../config/firebase";
import { doc, getDoc, updateDoc, deleteDoc, collection, query, where, getDocs, writeBatch, serverTimestamp } from "firebase/firestore";
import { signOut, updateProfile } from "firebase/auth";
import DataCipher from "../../utils/DataCipher";
import IdentityService from "../../services/IdentityService";
import { normalizeInstitute } from "../../utils/DataNormalizer";
import { getEventImageUrl } from "../../utils/eventMotion";
import calendarIcon from "../../assets/uit_calender.svg";
import codeIcon from "../../assets/iconoir_code.svg";
import checkIcon from "../../assets/mdi_tick-circle-outline.svg";
import certificateIcon from "../../assets/iconamoon_certificate-badge-thin.svg";
import Worikify from "../../assets/Workify.png";
import ProfileHeader from "../../components/Profile/ProfileHeader";
import ProfileAboutCard from "../../components/Profile/ProfileAboutCard";
import ProfileSecurityCard from "../../components/Profile/ProfileSecurityCard";
import ProfileDangerCard from "../../components/Profile/ProfileDangerCard";
import ProfileBadgesCard from "../../components/Profile/ProfileBadgesCard";
import ProfileTabs from "../../components/Profile/ProfileTabs";
import ProfileActivitySection from "../../components/Profile/ProfileActivitySection";
import ProfileProjectsSection from "../../components/Profile/ProfileProjectsSection";
import ProfileCertificatesSection from "../../components/Profile/ProfileCertificatesSection";
import {
  AdminQuickActions,
  AdminManagedEventsSection,
  AdminGovernanceSection,
} from "../../components/Profile/ProfileAdminSections";
import AddProjectModal from "../../components/Profile/AddProjectModal";
import AltEmailModal from "../../components/Profile/AltEmailModal";
import DeleteAccountModal from "../../components/Profile/DeleteAccountModal";
import myBadge1 from "../../assets/B1.svg";
import myBadge2 from "../../assets/B2.svg";
import myBadge3 from "../../assets/B3.svg";

/* ─────────────────────────────────────────────
   Loading skeleton — exact structural match
   to the real layout so there's no shift
───────────────────────────────────────────── */
const ProfileSkeleton = () => (
  <div className="profile-page" style={{ animation: "none" }}>
    <SEO title="Member Profile" description="View professional hubverse profile." />
    {/* Header skeleton */}
    <div
      style={{
        width: "100%",
        height: 335,
        background: "#d9cfc3",
        marginBottom: 70,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        className="skeleton-shimmer"
        style={{ position: "absolute", inset: 0, background: "rgba(255,255,255,0.08)" }}
      />
      {/* Avatar circle */}
      <div
        className="skeleton-block"
        style={{
          position: "absolute",
          left: 82,
          top: 69,
          width: 197,
          height: 197,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.18)",
        }}
      />
      {/* Name block */}
      <div
        className="skeleton-block"
        style={{
          position: "absolute",
          left: 296,
          top: 106,
          width: 320,
          height: 64,
          borderRadius: 10,
          background: "rgba(255,255,255,0.22)",
        }}
      />
      {/* Designation block */}
      <div
        className="skeleton-block"
        style={{
          position: "absolute",
          left: 296,
          top: 184,
          width: 220,
          height: 28,
          borderRadius: 6,
          background: "rgba(255,255,255,0.15)",
        }}
      />
    </div>

    {/* Content skeleton */}
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "406px 1fr",
        gap: 41,
        padding: "0 5% 50px",
      }}
    >
      {/* Sidebar */}
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        <div
          className="skeleton-block"
          style={{ height: 530, borderRadius: 30, background: "rgba(0,0,0,0.07)" }}
        />
        <div
          className="skeleton-block"
          style={{ height: 280, borderRadius: 30, background: "rgba(0,0,0,0.07)" }}
        />
      </div>

      {/* Main */}
      <div style={{ display: "flex", flexDirection: "column", gap: 40, marginTop: 20 }}>
        <div
          className="skeleton-block"
          style={{ height: 52, borderRadius: 8, background: "rgba(0,0,0,0.06)" }}
        />
        <div
          className="skeleton-block"
          style={{ height: 354, borderRadius: 33, background: "rgba(0,0,0,0.07)" }}
        />
        <div
          className="skeleton-block"
          style={{ height: 500, borderRadius: 30, background: "rgba(0,0,0,0.07)" }}
        />
      </div>
    </div>
  </div>
);

const ease = [0.22, 1, 0.36, 1];

/* ─────────────────────────────────────────────
   Main component
───────────────────────────────────────────── */
function Profile() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("Overview");
  const [loading, setLoading] = useState(true);
  const [isAltEmailModalOpen, setIsAltEmailModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isAddProjectModalOpen, setIsAddProjectModalOpen] = useState(false);

  const handleAddProject = async (newProject) => {
    const updatedProjects = [...(userData.projects || []), newProject];
    await handleUpdateProfile({ projects: updatedProjects });
  };

  const handleDeleteAccount = async () => {
    try {
      const uid = auth.currentUser?.uid;
      if (!uid) return;

      // 1. Wipe User Doc
      await deleteDoc(doc(db, "users", uid));

      // 2. Clear Session & Local
      localStorage.clear();
      sessionStorage.clear();

      // 3. Auth Logout
      await signOut(auth);

      // 4. Redirect
      navigate("/");
    } catch (err) {
      console.error("Delete Error:", err);
      alert("Failed to delete account. Please try again.");
    }
  };

  const [userData, setUserData] = useState({
    name: "",
    title: "",
    avatar: null,
    bio: "",
    location: "",
    university: "",
    website: "",
    stats: [
      { label: "Events", value: "0" },
      { label: "Wins", value: "0" },
      { label: "Friends", value: "0" },
    ],
    skills: [],
    badges: [],
    experience: [],
    education: "",
    activities: [],
    projects: [],
    certificates: [],
    linkedin: "",
    github: "",
  });

  /* ── Fetch profile (NEW backend logic — untouched) ── */
  useEffect(() => {
    const fetchProfile = async () => {
      const token = localStorage.getItem("token");
      const storedLocalUser = localStorage.getItem("user");

      if (!token || !storedLocalUser) {
        navigate("/login");
        return;
      }

      try {
        setLoading(true);
        const currentUser = auth.currentUser;
        const uid = currentUser?.uid;

        if (uid) {
          // 1. Session cache check (Economy Mode v4)
          const cache = sessionStorage.getItem(`profile_cache_v8_${uid}`);
          if (cache) {
            const parsedCache = JSON.parse(cache);
            if (parsedCache.stats && parsedCache.stats.length > 0) {
              setUserData(parsedCache);
              setLoading(false);
              return;
            }
          }

          const userDoc = await getDoc(doc(db, "users", uid));
          if (userDoc.exists()) {
            const data = userDoc.data();

            // 🛡️ SAFE DECRYPT: Handle legacy plain-text or missing data gracefully
            const decryptedName = await DataCipher.decrypt(data.name || currentUser?.displayName);
            const decryptedDesignation = await DataCipher.decrypt(data.designation || data.title || data.job_title);
            const decryptedCompany = await DataCipher.decrypt(data.company);
            const decryptedBio = await DataCipher.decrypt(data.bio);
            const decryptedLocation = await DataCipher.decrypt(data.location);
            const decryptedAltEmail = await DataCipher.decrypt(data.alt_email);

            let branch = await DataCipher.decrypt(data.branch);
            let year = await DataCipher.decrypt(data.year);

            const rollNo = (await DataCipher.decrypt(data.roll_no || data.rollNo)) ||
              (uid?.match(/^[0-9]{2}/) ? uid : null);
            const instId = data.institute_id || 1;

            // Dynamic campus discovery
            const instConfig = await IdentityService.getInstituteConfig(instId);
            const instName = data.institute_name || data.university || instConfig?.name || "VNR VJIET";

            if (!branch || !year || branch === "N/A" || year === "N/A") {
              if (rollNo) {
                const enriched = await IdentityService.getDetails(rollNo, instId);
                if (!branch || branch === "N/A") branch = enriched.branch;
                if (!year || year === "N/A") year = enriched.year;
              }
            }

            // Smart abbreviation (e.g. "Information Technology (IT)" → "IT")
            if (branch && branch.includes("(")) {
              const shortMatch = branch.match(/\(([^)]+)\)/);
              if (shortMatch) branch = shortMatch[1];
            }

            const userEmail = (data.email || auth.currentUser?.email || "").trim().toLowerCase();
            const regMap = new Map();

            // 1. Embedded registrations
            (data.registered_events || []).forEach(r => {
              if (r.eventId) regMap.set(r.eventId, {
                eventId: r.eventId,
                title: r.title || "Hubverse Event",
                date: r.date || r.timestamp || new Date(),
                image: r.posterUrl || r.imageUrl || r.image || r.poster || r.event_poster || r.banner || ""
              });
            });
            
            // 2. Subcollection registrations
            try {
              const subcolSnap = await getDocs(query(collection(db, "users", uid, "registrations")));
              subcolSnap.docs.forEach(d => {
                const item = d.data();
                const eid = item.eventId || item.event_id || (d.id.includes('_') ? d.id.split('_')[1] : null);
                if (eid) {
                  regMap.set(eid, {
                    eventId: eid,
                    title: item.title || item.event_title || "Hubverse Event",
                    date: item.timestamp || item.date || item.event_date || new Date(),
                    image: item.posterUrl || item.imageUrl || item.image || item.poster || item.event_poster || item.banner || ""
                  });
                }
              });
            } catch (e) {
              console.error("Failed to fetch subcollection registrations", e);
            }

            // 3. Global registrations
            try {
              const globalQueries = [
                getDocs(query(collection(db, "registrations"), where("uid", "==", uid))).catch(() => ({ docs: [] })),
                getDocs(query(collection(db, "registrations"), where("userId", "==", uid))).catch(() => ({ docs: [] })),
                getDocs(query(collection(db, "registrations"), where("user_id", "==", uid))).catch(() => ({ docs: [] }))
              ];
              if (userEmail) {
                globalQueries.push(
                  getDocs(query(collection(db, "registrations"), where("email", "==", userEmail))).catch(() => ({ docs: [] })),
                  getDocs(query(collection(db, "registrations"), where("userEmail", "==", userEmail))).catch(() => ({ docs: [] }))
                );
              }
              const globalSnaps = await Promise.all(globalQueries);
              globalSnaps.forEach(snap => {
                snap.docs.forEach(d => {
                  const item = d.data();
                  const eid = item.eventId || item.event_id || (d.id.includes('_') ? d.id.split('_')[1] : null);
                  if (eid && item.status !== 'payment_pending') {
                    if (!regMap.has(eid)) {
                      regMap.set(eid, {
                        eventId: eid,
                        title: item.event_title || item.title || "Hubverse Event",
                        date: item.timestamp || item.event_date || item.date || new Date(),
                        image: item.posterUrl || item.imageUrl || item.image || item.poster || item.event_poster || item.banner || ""
                      });
                    }
                  }
                });
              });
            } catch (e) {
              console.error("Failed to fetch global registrations for profile", e);
            }

            let allRegs = Array.from(regMap.values());

            const baseUrl = import.meta.env.VITE_API_URL || "";
            const enrichedRegs = await Promise.all(
              allRegs.map(async (reg) => {
                let img = reg.image || reg.posterUrl || reg.imageUrl || reg.poster || reg.event_poster || reg.banner || "";
                let title = reg.title || "Hubverse Event";
                if (reg.eventId && (!img || title === "Hubverse Event")) {
                  try {
                    const evSnap = await getDoc(doc(db, "events", reg.eventId));
                    if (evSnap.exists()) {
                      const evData = evSnap.data();
                      img = img || evData.posterUrl || evData.imageUrl || evData.image || evData.poster || evData.banner_url || evData.banner || "";
                      if (title === "Hubverse Event") title = evData.title || evData.name || title;
                    } else {
                      const festSnap = await getDoc(doc(db, "fests", reg.eventId));
                      if (festSnap.exists()) {
                        const fData = festSnap.data();
                        img = img || fData.posterUrl || fData.imageUrl || fData.image || fData.poster || fData.banner_url || fData.banner || "";
                        if (title === "Hubverse Event") title = fData.title || fData.name || title;
                      }
                    }
                  } catch (e) {
                    console.warn("Could not enrich event", reg.eventId, e);
                  }
                }
                return {
                  ...reg,
                  title,
                  image: getEventImageUrl({ posterUrl: img }, baseUrl)
                };
              })
            );

            const roleStr = (data.role || "").toLowerCase();
            const isAdmin = ["admin", "superadmin", "headadmin", "master", "host"].includes(roleStr);

            let hostedEvents = [];
            let totalAttendees = 0;

            if (isAdmin) {
              try {
                // Query events hosted by this user
                const qEv = query(collection(db, "events"), where("hostUid", "==", uid));
                const evSnap = await getDocs(qEv);
                evSnap.forEach((d) => {
                  const evData = d.data();
                  const attendees = Number(evData.registrationsCount || evData.attendeesCount || evData.participantsCount || 0);
                  totalAttendees += attendees;
                  hostedEvents.push({
                    id: d.id,
                    title: evData.title || evData.name || "Campus Event",
                    date: evData.date || evData.startDate || evData.timestamp,
                    status: evData.status || "Active",
                    attendees,
                    image: evData.posterUrl || evData.imageUrl || evData.image || evData.poster || evData.banner || "",
                    category: evData.category || "Event",
                  });
                });

                // Query fests hosted by this user
                const qFest = query(collection(db, "fests"), where("hostUid", "==", uid));
                const festSnap = await getDocs(qFest);
                festSnap.forEach((d) => {
                  const fData = d.data();
                  const attendees = Number(fData.registrationsCount || fData.attendeesCount || fData.participantsCount || 0);
                  totalAttendees += attendees;
                  hostedEvents.push({
                    id: d.id,
                    title: fData.title || fData.name || "Campus Fest",
                    date: fData.date || fData.startDate || fData.timestamp,
                    status: fData.status || "Active",
                    attendees,
                    image: fData.posterUrl || fData.imageUrl || fData.image || fData.poster || fData.banner || "",
                    category: "Fest",
                  });
                });
              } catch (err) {
                console.warn("Could not load admin events:", err);
              }
            }

            const adminRoleTitle =
              roleStr === "superadmin"
                ? "Super Administrator"
                : roleStr === "headadmin" || roleStr === "master"
                ? "Head Administrator"
                : "Campus Administrator";

            const computedStats = isAdmin
              ? [
                  { label: "Events Hosted", value: String(hostedEvents.length) },
                  { label: "Registrations", value: String(totalAttendees) },
                  { label: "Role Scope", value: "Campus Wide" },
                ]
              : [
                  { label: "Events", value: String(data.registrations_count || enrichedRegs.length || "0") },
                  { label: "Wins", value: String(data.wins_count || "0") },
                  { label: "Friends", value: String(data.friends_count || "0") },
                ];

            const finalData = {
              name: decryptedName || currentUser?.displayName || "",
              title: decryptedDesignation || (isAdmin ? adminRoleTitle : (data.title || data.job_title || "")),
              company: decryptedCompany || data.company || "",
              role: data.role || "student",
              bio: decryptedBio || data.bio || "",
              avatar:
                currentUser?.photoURL || data.picture || data.google_picture || null,
              location: decryptedLocation || data.location || "",
              alt_email: decryptedAltEmail || null,
              alt_email_verified: data.alt_email_verified || false,
              roll_no: rollNo,
              phone: (await DataCipher.decrypt(data.phone)) || null,
              institute_id: instId,
              branch: branch && branch !== "N/A" ? branch : "",
              year: year && year !== "N/A" ? year : "",
              university: instName || "",
              website: data.website || "",
              linkedin: data.linkedin || "",
              github: data.github || "",
              stats: computedStats,
              skills: data.skills || [],
              badges: data.badges || [],
              activities: data.activities || [],
              projects: data.projects || [],
              certificates: data.certificates || [],
              registeredEvents: enrichedRegs,
              hostedEvents: hostedEvents,
            };

            setUserData((prev) => ({ ...prev, ...finalData }));

            // Update session cache
            sessionStorage.setItem(
              `profile_cache_v8_${uid}`,
              JSON.stringify({ ...userData, ...finalData })
            );
          }
        }
      } catch (err) {
        console.error("Critical Profile Anchor Failure:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [navigate]);

  /* ── Update profile ── */
  const handleUpdateProfile = async (newData) => {
    const storedUser = localStorage.getItem("user");
    const currentUser = storedUser ? JSON.parse(storedUser) : null;
    const uid = currentUser?.uid || currentUser?.id;
    if (!uid) return;

    try {
      const mergedData = { ...userData, ...newData };
      
      // 🛡️ SECURITY: Explicitly OMIT sensitive fields that shouldn't be user-updatable
      const { role, banned, email, ...safeData } = mergedData;

      const payload = {
        bio: await DataCipher.encrypt(safeData.bio || ""),
        location: await DataCipher.encrypt(safeData.location || ""),
        phone: await DataCipher.encrypt(safeData.phone || ""), // 🔐 ENCRYPT PII
        institute: normalizeInstitute(safeData.institute || safeData.university) || "", // 🏛️ NORMALIZE AT SOURCE
        university: normalizeInstitute(safeData.institute || safeData.university) || "", // 🏛️ NORMALIZE AT SOURCE
        website: safeData.website || "",
        linkedin: safeData.linkedin || "",
        github: safeData.github || "",
        roll_no: await DataCipher.encrypt(safeData.roll_no || ""),
        branch: await DataCipher.encrypt(safeData.branch || ""),
        year: await DataCipher.encrypt(safeData.year || ""), // 🔐 ENCRYPT PII
        is_active: true,
        last_platform: "Web",
        updatedAt: new Date(),
      };

      if (safeData.name && safeData.name.trim()) {
        payload.name = await DataCipher.encrypt(safeData.name.trim());
        payload.displayName = safeData.name.trim();
      }

      if (safeData.projects) {
        payload.projects = safeData.projects;
      }

      const instId = userData.institute_id || 1;
      const enriched = await IdentityService.getDetails(newData.roll_no, instId);
      const updatedStats = [
        { label: "Events", value: userData.stats?.find((s) => s.label === "Events")?.value || "0" },
        { label: "Wins", value: userData.stats?.find((s) => s.label === "Wins")?.value || "0" },
        { label: "Friends", value: userData.stats?.find((s) => s.label === "Friends")?.value || "0" },
      ];

      setUserData((prev) => ({
        ...prev,
        ...newData,
        name: safeData.name ? safeData.name.trim() : prev.name,
        branch: newData.branch || enriched.branch || prev.branch,
        year: enriched.year || prev.year,
        stats: updatedStats,
      }));

      await updateDoc(doc(db, "users", uid), payload);

      // Sync Firebase Auth displayName
      if (auth.currentUser && safeData.name) {
        try {
          await updateProfile(auth.currentUser, { displayName: safeData.name.trim() });
        } catch (e) {
          console.warn("Auth displayName update warning:", e);
        }
      }

      // Sync localStorage
      if (storedUser && safeData.name) {
        const updatedLocal = { ...currentUser, name: safeData.name.trim(), displayName: safeData.name.trim() };
        localStorage.setItem("user", JSON.stringify(updatedLocal));
      }

      // Sync existing registrations for this user so historical tickets match new name
      if (safeData.name) {
        try {
          const encName = payload.name;
          const plainName = safeData.name.trim();
          const regQuery = query(collection(db, "registrations"), where("uid", "==", uid));
          const regDocs = await getDocs(regQuery);
          if (!regDocs.empty) {
            const batch = writeBatch(db);
            regDocs.forEach((rDoc) => {
              batch.update(rDoc.ref, {
                name: encName,
                userName: plainName,
                updatedAt: serverTimestamp()
              });
            });
            await batch.commit();
          }

          const userSubRegs = await getDocs(collection(db, "users", uid, "registrations"));
          if (!userSubRegs.empty) {
            const batchSub = writeBatch(db);
            userSubRegs.forEach((sDoc) => {
              batchSub.update(sDoc.ref, {
                name: encName,
                userName: plainName
              });
            });
            await batchSub.commit();
          }
        } catch (regSyncErr) {
          console.warn("Registrations name sync warning:", regSyncErr);
        }
      }

      const updatedCache = { ...userData, ...newData, name: safeData.name ? safeData.name.trim() : userData.name, stats: updatedStats };
      sessionStorage.setItem(`profile_cache_v7_${uid}`, JSON.stringify(updatedCache));
    } catch (err) {
      console.error("Profile sync error:", err);
      alert("Failed to save changes. Please check your connection.");
    }
  };

  const activitiesToShow = userData?.activities || [];
  const projectsToShow = userData?.projects || [];

  /* ── Loading state ── */
  if (loading) {
    return <ProfileSkeleton />;
  }

  const currentRole = (userData?.role || localStorage.getItem("userRole") || "").toLowerCase();
  const isCurrentUserAdmin = ["admin", "superadmin", "headadmin", "master", "host"].includes(currentRole);

  const profileTabs = isCurrentUserAdmin
    ? ["Overview", "Managed Events"]
    : ["Overview", "Project", "Events", "Certificates"];

  /* ── Main render ── */
  return (
    <>
      <SEO
        title={isCurrentUserAdmin ? `Admin Profile: ${userData.name || "Hubverse Administrator"}` : `Member: ${userData.name || "Hubverse Member"}`}
        description={userData.bio || (isCurrentUserAdmin ? "Campus Administrator at Hubverse Community." : "Student at Hubverse Community.")}
        image={userData.avatar}
      />
      <motion.div
        className="profile-page"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35, ease }}
      >
        <motion.div
          initial={{ y: -30, opacity: 0, filter: "blur(6px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.45, ease }}
        >
          <ProfileHeader userData={userData} setUserData={setUserData} />
        </motion.div>

        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.45, ease, delay: 0.08 }}
        >
          <div className="profile-content">
            <aside className="profile-sidebar">
              <ProfileAboutCard userData={userData} onUpdate={handleUpdateProfile} />
              <ProfileSecurityCard userData={userData} onAddAltEmail={() => setIsAltEmailModalOpen(true)} />
              <ProfileBadgesCard userData={userData} />
              <ProfileDangerCard onDelete={() => setIsDeleteModalOpen(true)} />
            </aside>

            <main className="profile-main">
              <ProfileTabs activeTab={activeTab} setActiveTab={setActiveTab} tabs={profileTabs} />

              <div className="tab-content" key={activeTab}>
                {activeTab === "Overview" && (
                  <>
                    {isCurrentUserAdmin && <AdminQuickActions />}
                    <ProfileActivitySection
                      activities={activitiesToShow}
                      title={isCurrentUserAdmin ? "Administrative Activity" : "Recent Activity"}
                      emptyMessage={isCurrentUserAdmin ? "No recent administrative activity logged." : "No recent activity yet."}
                    />
                    {!isCurrentUserAdmin && (
                      <ProfileCertificatesSection certificates={userData?.certificates || []} />
                    )}
                  </>
                )}

                {activeTab === "Managed Events" && (
                  <AdminManagedEventsSection events={userData?.hostedEvents || []} />
                )}

                {activeTab === "Project" && (
                  <ProfileProjectsSection projects={projectsToShow} onAddProject={() => setIsAddProjectModalOpen(true)} />
                )}

                {activeTab === "Events" && (
                  <ProfileActivitySection 
                    title="Events Participated"
                    emptyMessage="No events participated yet."
                    activities={userData.registeredEvents?.map(reg => {
                      let timeStr = "Recently";
                      if (reg.date) {
                        const dateObj = reg.date.toDate ? reg.date.toDate() : (reg.date.seconds ? new Date(reg.date.seconds * 1000) : new Date(reg.date));
                        if (!isNaN(dateObj.getTime())) {
                           timeStr = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                        }
                      }
                      return {
                        id: reg.eventId,
                        text: reg.title || "Hubverse Event",
                        time: timeStr,
                        image: reg.image
                      };
                    }) || []} 
                  />
                )}

                {activeTab === "Certificates" && (
                  <ProfileCertificatesSection certificates={userData?.certificates || []} />
                )}
              </div>
            </main>
          </div>
        </motion.div>

        <AltEmailModal
          isOpen={isAltEmailModalOpen}
          onClose={() => setIsAltEmailModalOpen(false)}
          user={{ ...userData, uid: (JSON.parse(localStorage.getItem('user'))?.uid || JSON.parse(localStorage.getItem('user'))?.id) }}
          onUpdate={(newData) => setUserData(prev => ({ ...prev, ...newData }))}
        />

        <AddProjectModal
          isOpen={isAddProjectModalOpen}
          onClose={() => setIsAddProjectModalOpen(false)}
          onSave={handleAddProject}
        />

        <DeleteAccountModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={handleDeleteAccount}
        />
      </motion.div>
    </>
  );
}

export default Profile;
