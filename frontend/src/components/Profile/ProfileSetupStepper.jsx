import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { db } from "../../config/firebase";
import { doc, updateDoc, setDoc, serverTimestamp, getDoc } from "firebase/firestore";
import IdentityService from "../../services/IdentityService";
import DataCipher from "../../utils/DataCipher";
import { COLLEGES, PATTERNS } from "../../data/colleges";
import { STATES } from "../../data/states";
import SearchableSelect from "../UI/SearchableSelect";
import background from "../../assets/registeration-1.jpg";
import "./ProfileSetupStepper.css";

const ProfileSetupStepper = ({ user, onComplete, mode = "setup" }) => {
  const isUpdateMode = mode === "legal_update";
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [userRole, setUserRole] = useState("student"); // student, faculty, industry

  const nextStep = async () => {
    setLoading(true);
    try {
      await saveProgress();
      setStep(prev => Math.min(prev + 1, 4));
    } catch (err) {
      console.error("Step Transition Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const [formData, setFormData] = useState({
    roll_no: "",
    branch: "",
    year: "",
    institute: "",
    phone: "",
    job_title: "",
    company: "",
    bio: "",
    linkedin: "",
    instagram: "",
    skills: [],
    state: "",
    address: "",
    pincode: "",
    agreedToTerms: false
  });

  const DRAFT_KEY = `hubverse_profile_draft_${user?.uid}`;

  // 1. 📂 RESTORE DRAFT ON MOUNT
  useEffect(() => {
    const savedDraft = localStorage.getItem(DRAFT_KEY);
    if (savedDraft) {
      try {
        const { data, role, step: savedStep } = JSON.parse(savedDraft);
        setFormData(prev => ({ ...prev, ...data }));
        setUserRole(role || "student");
        if (savedStep) setStep(savedStep);
        console.log("📝 Hubverse Profile Draft Restored.");
      } catch (e) {
        console.error("Failed to restore profile draft:", e);
      }
    }
  }, [DRAFT_KEY]);

  // 📂 FETCH & PRE-POPULATE PROFILE FROM FIRESTORE ON MOUNT
  useEffect(() => {
    const fetchProfile = async () => {
      if (!user?.uid) return;
      setLoading(true);
      try {
        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const data = userSnap.data();
          
          // Decrypt all sensitive fields if they exist
          const sensitiveFields = [
            'phone', 'roll_no', 'branch', 'year', 'bio',
            'linkedin', 'instagram', 'job_title', 'company', 'state', 'address', 'pincode'
          ];
          
          const decryptedData = {};
          await Promise.all(sensitiveFields.map(async field => {
            if (data[field]) {
              try {
                decryptedData[field] = await DataCipher.decrypt(data[field]);
              } catch (e) {
                decryptedData[field] = data[field];
              }
            }
          }));

          // Set the decrypted fields in state, with appropriate fallbacks
          setFormData(prev => ({
            ...prev,
            roll_no: decryptedData.roll_no || data.roll_no || "",
            branch: decryptedData.branch || data.branch || "",
            year: decryptedData.year || data.year || "",
            institute: data.institute || "",
            phone: decryptedData.phone || data.phone || "",
            job_title: decryptedData.job_title || data.job_title || "",
            company: decryptedData.company || data.company || "",
            bio: decryptedData.bio || data.bio || "",
            linkedin: decryptedData.linkedin || data.linkedin || "",
            instagram: decryptedData.instagram || data.instagram || "",
            skills: data.skills || [],
            state: decryptedData.state || data.state || "",
            address: decryptedData.address || data.address || "",
            pincode: decryptedData.pincode || data.pincode || "",
          }));

          if (data.role) {
            const lowerRole = data.role.toLowerCase();
            if (["student", "faculty", "industry"].includes(lowerRole)) {
              setUserRole(lowerRole);
            }
          }
        }
      } catch (err) {
        console.error("Failed to pre-populate user profile from Firestore:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [user?.uid]);

  // 2. 💾 AUTO-SAVE DRAFT ON CHANGE
  useEffect(() => {
    if (loading || isSubmitted) return;
    const timeoutId = setTimeout(() => {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        data: formData,
        role: userRole,
        step: step
      }));
    }, 500); // Debounce to save performance

    return () => clearTimeout(timeoutId);
  }, [formData, userRole, step, DRAFT_KEY, loading, isSubmitted]);

  const selectedCollege = COLLEGES.find(c => c.name === formData.institute);
  const collegeType = selectedCollege?.type || "JNTUH";
  const patternInfo = PATTERNS[collegeType] || { format: "Custom", example: "Your ID" };
  const isOtherInstitute = formData.institute === "Other";

  // Auto-resolve identity for students
  useEffect(() => {
    const resolveIdentity = async () => {
      if (userRole === "student" && formData.roll_no && formData.roll_no.length >= 6 && !isOtherInstitute) {
        const details = await IdentityService.getDetails(formData.roll_no);
        setFormData(prev => ({
          ...prev,
          branch: (details.branch && details.branch !== "N/A") ? details.branch : prev.branch,
          year: (details.year && details.year !== "N/A") ? details.year : prev.year,
          institute: (!prev.institute && details.college) ? details.college : prev.institute
        }));
      }
    };
    resolveIdentity();
  }, [formData.roll_no, userRole, isOtherInstitute]);

  // Validation Logic
  const isStep1Valid = () => {
    if (!formData.phone || formData.phone.length < 10) return false;
    if (userRole !== 'industry' && !formData.institute) return false;
    
    if (userRole === 'student') {
      return formData.roll_no && formData.branch && formData.year;
    }
    const baseValid = userRole === 'industry' ? (formData.job_title && formData.company) : formData.job_title;
    return baseValid && formData.agreedToTerms;
  };

  const saveProgress = async (partialData = {}) => {
    try {
      const userRef = doc(db, "users", user.uid);
      let cleanData = {};

      if (isUpdateMode) {
        // 🛡️ LEGAL UPDATE ISOLATION: Only write metadata, never overwrite profile details
        cleanData = {
          ...partialData,
          updated_at: serverTimestamp()
        };
      } else {
        // Normal profile setup: save form data and encrypt sensitive details
        cleanData = {
          ...formData,
          ...partialData,
          updated_at: serverTimestamp()
        };

        const finalInstitute = isOtherInstitute ? formData.custom_institute : formData.institute;
        if (finalInstitute) cleanData.institute = finalInstitute;

        const finalBranch = formData.branch === "Other / Non-Engineering" ? formData.custom_branch : formData.branch;
        if (finalBranch) cleanData.branch = finalBranch;

        // 🛡️ SECURITY: Prevent Role Escalation (Strict Whitelist)
        const allowedRoles = ["STUDENT", "FACULTY", "INDUSTRY"];
        const candidateRole = (userRole || "STUDENT").toUpperCase();
        cleanData.role = allowedRoles.includes(candidateRole) ? candidateRole : "STUDENT";

        // 🔐 ENCRYPT ALL SENSITIVE FIELDS (Expanded PII Whitelist)
        const sensitiveFields = [
          'phone', 'roll_no', 'branch', 'year', 'bio',
          'linkedin', 'instagram', 'job_title', 'company', 'state', 'address', 'pincode'
        ];
        await Promise.all(sensitiveFields.map(async field => {
          if (cleanData[field]) {
            cleanData[field] = await DataCipher.encrypt(cleanData[field]);
          }
        }));

        // 🧹 CLEANUP: Remove temp UI fields
        delete cleanData.custom_institute;
        delete cleanData.custom_branch;
      }

      await setDoc(userRef, cleanData, { merge: true });
    } catch (err) {
      console.error("Progress Save Error:", err);
      throw err;
    }
  };

  const handleSkip = async () => {
    setLoading(true);
    try {
      await saveProgress({ setup_skipped: true });
      setIsSubmitted(true);
      localStorage.removeItem(DRAFT_KEY);
      if (typeof onComplete === "function") {
        onComplete();
      }
    } catch (err) {
      console.error("Skip Error:", err);
      alert("Failed to skip setup. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await saveProgress({
        setup_completed: true,
        setup_skipped: false,
        terms_version: 2,
        agreed_to_terms_at: serverTimestamp()
      });
      setIsSubmitted(true);
      localStorage.removeItem(DRAFT_KEY);
      if (mode !== "legal_update") {
        sessionStorage.setItem('hubverse_first_login', 'true');
      }
      if (typeof onComplete === "function") {
        onComplete();
      }
    } catch (err) {
      console.error("Setup Error:", err);
      alert("Failed to complete setup: " + (err.message || "Network error. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 25 } }
  };

  return (
    <div className="stepper-page-root">
      {/* Side Image Column */}
      <div className="stepper-image-side">
        <img src={background} alt="Background" />
        <div className="stepper-image-overlay">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="brand-floating"
          >
            HUBVERSE
          </motion.div>
        </div>
      </div>

      {/* Form Content Side */}
      <div className="stepper-form-side">
        <div className="stepper-form-container">

          <div className="stepper-header">
            <div className="stepper-header-top">
              <div className="progress-indicator">
                {userRole === 'student' ? `Step ${step} of 4` : "Quick Setup"}
              </div>
            </div>
            <div className="progress-bar-bg">
              <motion.div
                className="progress-bar-fill"
                animate={{ width: userRole === 'student' ? `${(step / 4) * 100}%` : '100%' }}
              />
            </div>
          </div>

          <AnimatePresence mode="wait">
            {(isUpdateMode || step === 4) ? (
              <motion.div key="step4" initial="hidden" animate="show" exit="hidden" className="step-content">
                <motion.h2 variants={itemVariants}>{isUpdateMode ? "Legal Update Required ⚖️" : "Final Polish ✨"}</motion.h2>
                <motion.p variants={itemVariants} className="subtitle">
                  {isUpdateMode
                    ? "We've updated our policies to protect you and your data. Please review and agree."
                    : "Select your core strengths."}
                </motion.p>

                {!isUpdateMode && (
                  <motion.div className="skills-container" variants={itemVariants}>
                    {["Leadership", "Public Speaking", "Development", "Design", "Research", "Management", "Content", "Marketing"].map(skill => (
                      <button
                        key={skill}
                        className={`skill-item ${formData.skills.includes(skill) ? "active" : ""}`}
                        onClick={() => {
                          const newSkills = formData.skills.includes(skill)
                            ? formData.skills.filter(s => s !== skill)
                            : [...formData.skills, skill];
                          setFormData({ ...formData, skills: newSkills });
                        }}
                      >
                        {skill}
                      </button>
                    ))}
                  </motion.div>
                )}

                <motion.div
                  className="terms-agreement-container"
                  variants={itemVariants}
                  style={{
                    marginTop: '24px',
                    padding: '16px',
                    background: '#fff',
                    borderRadius: '20px',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                    border: '1px solid rgba(139, 90, 43, 0.1)'
                  }}
                >
                  <div
                    onClick={() => setFormData({ ...formData, agreedToTerms: !formData.agreedToTerms })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      padding: '12px',
                      background: formData.agreedToTerms ? 'rgba(139, 90, 43, 0.05)' : 'transparent',
                      borderRadius: '12px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '6px',
                      border: '2px solid #8B5A2B',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: formData.agreedToTerms ? '#8B5A2B' : 'transparent',
                      color: '#fff',
                      fontSize: '14px'
                    }}>
                      {formData.agreedToTerms && "✓"}
                    </div>
                    <p style={{ fontSize: '14px', color: '#444', margin: 0, fontWeight: '500', lineHeight: '1.4' }}>
                      I have read and agree to the <a href="/terms-of-service" target="_blank" onClick={(e) => e.stopPropagation()} style={{ color: '#8B5A2B', fontWeight: 'bold', textDecoration: 'underline' }}>Terms</a> and <a href="/privacy-policy" target="_blank" onClick={(e) => e.stopPropagation()} style={{ color: '#8B5A2B', fontWeight: 'bold', textDecoration: 'underline' }}>Privacy Policy</a>.
                    </p>
                  </div>
                </motion.div>

                <div className="stepper-footer">
                  {!isUpdateMode && <button className="stepper-ghost-btn" onClick={() => setStep(3)}>Back</button>}
                  <button className="stepper-primary-btn launch" onClick={handleSubmit} disabled={loading || !formData.agreedToTerms} style={{ width: isUpdateMode ? '100%' : 'auto' }}>
                    {loading ? "Saving..." : isUpdateMode ? "Agree & Continue" : "Complete Setup"}
                  </button>
                </div>
              </motion.div>
            ) : step === 1 ? (
              <motion.div key="step1" initial="hidden" animate="show" exit="hidden" className="step-content">
                <motion.h2 variants={itemVariants}>Who are you? ✨</motion.h2>
                <motion.p variants={itemVariants} className="subtitle">Tell us a bit about yourself to personalize your experience.</motion.p>

                <motion.div className="role-selector" variants={itemVariants}>
                  <button className={userRole === 'student' ? 'active' : ''} onClick={() => setUserRole('student')}>Student</button>
                  <button className={userRole === 'faculty' ? 'active' : ''} onClick={() => setUserRole('faculty')}>Faculty</button>
                  <button className={userRole === 'industry' ? 'active' : ''} onClick={() => setUserRole('industry')}>Working Professional</button>
                </motion.div>

                <div className="input-grid">
                  {userRole !== 'industry' && (
                    <>
                      <SearchableSelect
                        label="Institute / Organization"
                        options={COLLEGES}
                        placeholder="Search College or Office..."
                        searchPlaceholder="Type college name or code..."
                        value={formData.institute === "Other" ? "Other" : formData.institute}
                        onChange={(val) => setFormData({ ...formData, institute: val })}
                      />

                      {isOtherInstitute && (
                        <motion.div className="input-group" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                          <label>Custom Institute Name</label>
                          <input
                            type="text"
                            placeholder="Type your college name..."
                            value={formData.custom_institute || ""}
                            onChange={e => setFormData({ ...formData, custom_institute: e.target.value })}
                          />
                        </motion.div>
                      )}
                    </>
                  )}

                  <motion.div className="input-group" variants={itemVariants}>
                    <label>WhatsApp Number (Required)</label>
                    <input
                      type="tel"
                      placeholder="10-digit mobile number"
                      value={formData.phone}
                      maxLength={10}
                      onChange={e => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '') })}
                    />
                  </motion.div>

                  {userRole === 'student' ? (
                    <>
                      <motion.div className="input-group" variants={itemVariants}>
                        <div className="label-with-hint">
                          <label>Roll Number / ID</label>
                          {!isOtherInstitute && <span className="pattern-hint">Pattern: {patternInfo.format}</span>}
                        </div>
                        <input
                          type="text"
                          placeholder={isOtherInstitute ? "Enter your ID" : patternInfo.example}
                          value={formData.roll_no}
                          onChange={e => setFormData({ ...formData, roll_no: e.target.value.toUpperCase() })}
                        />
                      </motion.div>
                      <div className="row">
                        <div className="input-group">
                          <label>Branch</label>
                          <select
                            className="form-input"
                            value={formData.branch}
                            onChange={e => setFormData({ ...formData, branch: e.target.value })}
                          >
                            <option value="" disabled>Select your branch</option>
                            <option value="Computer Science Engineering (CSE)">Computer Science Engineering (CSE)</option>
                            <option value="Information Technology (IT)">Information Technology (IT)</option>
                            <option value="Electronics & Communication Engineering (ECE)">Electronics & Communication Engineering (ECE)</option>
                            <option value="Electrical & Electronics Engineering (EEE)">Electrical & Electronics Engineering (EEE)</option>
                            <option value="Mechanical Engineering (ME)">Mechanical Engineering (ME)</option>
                            <option value="Civil Engineering (CE)">Civil Engineering (CE)</option>
                            <option value="Artificial Intelligence & Machine Learning (AIML / CSM)">Artificial Intelligence & Machine Learning (AIML / CSM)</option>
                            <option value="Artificial Intelligence & Data Science (AIDS)">Artificial Intelligence & Data Science (AIDS)</option>
                            <option value="Data Science (CSD)">Data Science (CSD)</option>
                            <option value="Computer Science & Business Systems (CSBS)">Computer Science & Business Systems (CSBS)</option>
                            <option value="Information Security (CSG)">Information Security (CSG)</option>
                            <option value="Cyber Security (CSC / CYBER)">Cyber Security (CSC / CYBER)</option>
                            <option value="Electronics & Instrumentation Engineering (EIE)">Electronics & Instrumentation Engineering (EIE)</option>
                            <option value="Automobile Engineering (AE)">Automobile Engineering (AE)</option>
                            <option value="Chemical Engineering">Chemical Engineering</option>
                            <option value="Aeronautical / Aerospace Engineering">Aeronautical / Aerospace Engineering</option>
                            <option value="Bio-Technology">Bio-Technology</option>
                            <option value="BBA / MBA">BBA / MBA</option>
                            <option value="BCA / MCA">BCA / MCA</option>
                            <option value="B.Com / M.Com">B.Com / M.Com</option>
                            <option value="B.Sc / M.Sc">B.Sc / M.Sc</option>
                            <option value="Other / Non-Engineering">Other / Non-Engineering</option>
                          </select>
                        </div>
                        {formData.branch === "Other / Non-Engineering" && (
                          <motion.div className="input-group" style={{ gridColumn: '1 / -1' }} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                            <label>Custom Branch / Department Name</label>
                            <input
                              type="text"
                              placeholder="Type your branch name..."
                              value={formData.custom_branch || ""}
                              onChange={e => setFormData({ ...formData, custom_branch: e.target.value })}
                            />
                          </motion.div>
                        )}
                        <div className="input-group">
                          <label>Year</label>
                          <select
                            className="form-input"
                            value={formData.year}
                            onChange={e => setFormData({ ...formData, year: e.target.value })}
                          >
                            <option value="" disabled>Select Year</option>
                            <option value="1st Year">1st Year</option>
                            <option value="2nd Year">2nd Year</option>
                            <option value="3rd Year">3rd Year</option>
                            <option value="4th Year">4th Year</option>
                            <option value="Passed Out / Graduated">Passed Out / Graduated</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <motion.div className="input-group" variants={itemVariants}>
                        <label>Current Designation</label>
                        <input
                          type="text"
                          placeholder="e.g. Software Engineer or Professor"
                          value={formData.job_title}
                          onChange={e => setFormData({ ...formData, job_title: e.target.value })}
                        />
                      </motion.div>
                      {userRole === 'industry' && (
                        <motion.div className="input-group" variants={itemVariants}>
                          <label>Company Name</label>
                          <input
                            type="text"
                            placeholder="e.g. Google, TCS, etc."
                            value={formData.company || ""}
                            onChange={e => setFormData({ ...formData, company: e.target.value })}
                          />
                        </motion.div>
                      )}
                    </>
                  )}
                </div>

                {userRole !== 'student' && (
                  <motion.div
                    variants={itemVariants}
                    style={{
                      marginTop: '10px',
                      marginBottom: '32px',
                      padding: '16px',
                      background: '#fff',
                      borderRadius: '20px',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                      border: '1px solid rgba(139, 90, 43, 0.1)'
                    }}
                  >
                    <div
                      onClick={() => setFormData({ ...formData, agreedToTerms: !formData.agreedToTerms })}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '14px',
                        padding: '12px',
                        background: formData.agreedToTerms ? 'rgba(139, 90, 43, 0.05)' : 'transparent',
                        borderRadius: '12px',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <div style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '6px',
                        border: '2px solid #8B5A2B',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: formData.agreedToTerms ? '#8B5A2B' : 'transparent',
                        color: '#fff',
                        fontSize: '14px'
                      }}>
                        {formData.agreedToTerms && "✓"}
                      </div>
                      <p style={{ fontSize: '14px', color: '#444', margin: 0, fontWeight: '500', lineHeight: '1.4' }}>
                        I have read and agree to the <a href="/terms-of-service" target="_blank" onClick={(e) => e.stopPropagation()} style={{ color: '#8B5A2B', fontWeight: 'bold', textDecoration: 'underline' }}>Terms</a> and <a href="/privacy-policy" target="_blank" onClick={(e) => e.stopPropagation()} style={{ color: '#8B5A2B', fontWeight: 'bold', textDecoration: 'underline' }}>Privacy Policy</a>.
                      </p>
                    </div>
                  </motion.div>
                )}

                <motion.button
                  variants={itemVariants}
                  className="stepper-primary-btn"
                  onClick={userRole === 'student' ? () => setStep(2) : handleSubmit}
                  disabled={!isStep1Valid() || (userRole !== 'student' && loading)}
                >
                  {userRole === 'student' ? "Continue" : (loading ? "Saving..." : "Complete Setup")}
                </motion.button>
              </motion.div>
            ) : step === 2 ? (
              <motion.div key="step2" initial="hidden" animate="show" exit="hidden" className="step-content">
                <motion.h2 variants={itemVariants}>Where are you from? 📍</motion.h2>
                <motion.p variants={itemVariants} className="subtitle">Select your state or union territory.</motion.p>

                <div className="input-grid">
                  <SearchableSelect
                    label="State / Union Territory"
                    options={STATES}
                    placeholder="Search your state..."
                    searchPlaceholder="Type state name..."
                    value={formData.state}
                    onChange={(val) => setFormData({ ...formData, state: val })}
                  />

                  <motion.div className="input-group" variants={itemVariants} style={{ marginTop: '20px' }}>
                    <label>Permanent Address</label>
                    <textarea
                      placeholder="Street, Area, Building..."
                      value={formData.address}
                      onChange={e => setFormData({ ...formData, address: e.target.value })}
                      rows="2"
                    />
                  </motion.div>

                  <motion.div className="input-group" variants={itemVariants} style={{ marginTop: '20px' }}>
                    <label>PIN Code</label>
                    <input
                      type="text"
                      placeholder="6-digit PIN"
                      value={formData.pincode}
                      maxLength={6}
                      onChange={e => setFormData({ ...formData, pincode: e.target.value.replace(/\D/g, '') })}
                    />
                  </motion.div>
                </div>

                <div className="stepper-footer">
                  <button className="stepper-ghost-btn" onClick={() => setStep(1)}>Back</button>
                  <button
                    className="stepper-primary-btn"
                    onClick={() => setStep(3)}
                    disabled={!formData.state}
                  >
                    Continue
                  </button>
                </div>
              </motion.div>
            ) : step === 3 ? (
              <motion.div key="step3" initial="hidden" animate="show" exit="hidden" className="step-content">
                <motion.h2 variants={itemVariants}>Tell us more 🌐</motion.h2>
                <motion.p variants={itemVariants} className="subtitle">Let the community know what you do.</motion.p>

                <motion.div className="input-group" variants={itemVariants}>
                  <label>Professional Bio</label>
                  <textarea
                    placeholder="Short summary of your experience or interests..."
                    value={formData.bio}
                    onChange={e => setFormData({ ...formData, bio: e.target.value })}
                    rows="4"
                  />
                </motion.div>

                <motion.div className="input-group" variants={itemVariants}>
                  <label>LinkedIn Profile (URL)</label>
                  <input
                    type="url"
                    placeholder="https://linkedin.com/in/..."
                    value={formData.linkedin}
                    onChange={e => setFormData({ ...formData, linkedin: e.target.value })}
                  />
                </motion.div>

                <div className="stepper-footer">
                  <button className="stepper-ghost-btn" onClick={() => setStep(2)}>Back</button>
                  <button className="stepper-primary-btn" onClick={() => setStep(4)}>Almost there</button>
                </div>
              </motion.div>
            ) : null}

          </AnimatePresence>

        </div>
      </div>
    </div>
  );
};

export default ProfileSetupStepper;
