import { useState, useEffect } from "react";
import "./Profile.css";
import SEO from "../../components/Security/SEO";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import api from "../../services/api";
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
      localStorage.clear();
      sessionStorage.clear();
      navigate("/login");
    } catch (err) {
      console.error("Delete Error:", err);
    }
  };

  const [userData, setUserData] = useState({
    name: "",
    title: "Student",
    avatar: null,
    bio: "",
    location: "",
    university: "Host Institute",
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

  useEffect(() => {
    const fetchProfile = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        navigate("/login");
        return;
      }

      try {
        setLoading(true);
        const me = await api.get('/auth/me');
        if (me && me.email) {
          const rawName = me.name || me.email?.split('@')[0] || "User";

          let regs = [];
          try {
            const myRegs = await api.get('/registrations/my');
            if (Array.isArray(myRegs)) regs = myRegs;
          } catch (e) {}

          const baseUrl = import.meta.env.VITE_API_URL || "";
          const enrichedRegs = regs.map(r => ({
            eventId: r.event_id || r.eventId,
            title: r.event_title || r.title || "Hubverse Event",
            date: r.event_date || r.date || "",
            image: getEventImageUrl({ posterUrl: r.banner_url || r.event_poster || r.poster || "" }, baseUrl)
          }));

          const finalData = {
            name: rawName,
            title: me.job_title || me.designation || (me.role === 'admin' ? 'Administrator' : 'Student'),
            company: me.company || "",
            role: me.role || "student",
            bio: me.bio || "",
            avatar: me.avatar_url || me.picture || me.google_picture || null,
            location: me.address || me.city || me.location || "",
            alt_email: me.alt_email || null,
            roll_no: me.roll_no || "",
            phone: me.whatsapp || me.phone || null,
            branch: me.branch || "",
            year: me.year || "",
            university: me.college || "VNR VJIET",
            website: me.website || "",
            linkedin: me.linkedin || "",
            github: me.github || "",
            stats: [
              { label: "Events", value: String(enrichedRegs.length) },
              { label: "Wins", value: "0" },
              { label: "Friends", value: "0" },
            ],
            skills: Array.isArray(me.skills) ? me.skills : [],
            interests: Array.isArray(me.interests) ? me.interests : [],
            registeredEvents: enrichedRegs,
          };

          setUserData(prev => ({ ...prev, ...finalData }));
        }
      } catch (err) {
        console.error("Fetch profile error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [navigate]);

  const handleUpdateProfile = async (newData) => {
    try {
      const merged = { ...userData, ...newData };
      await api.put('/auth/profile', {
        name: merged.name,
        bio: merged.bio,
        location: merged.location,
        address: merged.location,
        branch: merged.branch,
        year: merged.year,
        roll_no: merged.roll_no,
        linkedin: merged.linkedin,
        github: merged.github,
        skills: merged.skills
      });

      setUserData(merged);
    } catch (err) {
      console.error("Update profile error:", err);
    }
  };

  const activitiesToShow = userData?.activities || [];
  const projectsToShow = userData?.projects || [];

  /* ── Loading state ── */
  if (loading) {
    return <ProfileSkeleton />;
  }

  /* ── Main render ── */
  return (
    <>
      <SEO
        title={`Member: ${userData.name || "Hubverse Member"}`}
        description={userData.bio || "Student at Hubverse Community."}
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
              <ProfileTabs activeTab={activeTab} setActiveTab={setActiveTab} />

              <div className="tab-content" key={activeTab}>
                {activeTab === "Overview" && (
                  <>
                    <ProfileActivitySection activities={activitiesToShow} />
                    <ProfileCertificatesSection certificates={userData?.certificates || []} />
                  </>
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
