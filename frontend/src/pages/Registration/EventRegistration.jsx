import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useThrottle } from '../../hooks/usePerformance';
import { Link, useLocation, useSearchParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from "framer-motion";
import { getColor } from 'colorthief';
import { db, auth, functions } from '../../config/firebase';
import SEO from '../../components/Security/SEO';
import {
  collection, addDoc, query, where, getDocs, onSnapshot,
  serverTimestamp, doc, getDoc, runTransaction, arrayUnion, writeBatch, setDoc
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { generateInvoice } from '../../utils/InvoiceGenerator';
import './EventRegistration.css';
import {
  getEventCategory, getEventImageUrl, getEventMotionId,
  getEventTitle, getEventVenue,
} from "../../utils/eventMotion";
import PaymentService from '../../services/PaymentService';
import DataCipher from '../../utils/DataCipher';
import NotificationService from '../../services/NotificationService';
// PlatformFeedback replaced with inline premium components below

import { normalizeInstitute } from '../../utils/DataNormalizer';
import { validateAudienceEligibility } from '../../utils/audienceValidation';
import ScheduleModal from './ScheduleModal';
import QrModal from '../../components/MyEvents/QrModal';

import { useCinematicScroll } from '../../utils/useCinematicScroll';

import { Clock, Users, MapPin, Calendar, Ticket as LucideTicket, Share2 as LucideShare2, Check, Lock, Tag, ChevronDown, AlertCircle as LucideAlertCircle, Loader2, Upload, Phone, Mail, PhoneCall } from 'lucide-react';

import certificateIcon from "../../assets/certificate.png";
import foodCouponIcon from "../../assets/food-coupon.png";
import parkingPassIcon from "../../assets/parking-pass.png";
import eventKitIcon from "../../assets/event-kit.png";

import approvalRequiredIcon from "../../assets/approval-required.png";
import feedbackFormIcon from "../../assets/feedback-form.png";
import seatPickerIcon from "../../assets/seat-picker.png";
import qrScanningIcon from "../../assets/qr-scanning.png";
import foodCouponsFeatureIcon from "../../assets/food-coupons-feature.png";
import parkingAccessIcon from "../../assets/parking-access.png";

/* ── Cinematic exit helper ── */
const cleanPrice = (val) => parseFloat(String(val || 0).replace(/[^\d.]/g, '')) || 0;

// Event Services add-on prices (mirrors the hardcoded ₹ values shown on each service card)
const SERVICE_PRICES = {
  certificate: 49,
  food: 149,
  parking: 99,
  kit: 199,
};

const SERVICE_LABELS = {
  certificate: 'Certificate',
  food: 'Food Coupon',
  parking: 'Parking Pass',
  kit: 'Event Kit',
};

// Fallback background used on the event poster card when no banner/poster image
// is set on the event. Replace with a hosted asset path (e.g. /assets/poster-fallback.jpg)
// or a CDN URL of your choice - keep it in the same warm brown theme as the rest of the page.
const defaultPosterBg = "/assets/poster-fallback-brown.jpg";

const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
});

const escapeHtml = (unsafe) => {
  return (unsafe || "").toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

// --- CUSTOM RAZORPAY BUTTON COMPONENT ---

import UploadService from '../../services/UploadService';
import SmoothSelect from '../Host/SmoothSelect';
import { storage } from '../../config/firebase';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

const EventRegistration = () => {
  const [uploadingFiles, setUploadingFiles] = useState({});
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const eventId = searchParams.get('event');
  const previewEvent = location.state?.eventPreview || null;
  const isDraft = location.state?.isDraft || false; // New flag to distinguish drafts
  const motionSource = location.state?.motionSource || "";

  // FIX: Only use previewEvent as initial state if it's a DRAFT/NEW preview.
  // For existing events, start with null to avoid showing stale cached data.
  const [event, setEvent] = useState(isDraft ? previewEvent : null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [userRegistration, setUserRegistration] = useState(null);
  const [userProfile, setUserProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
      return null;
    }
  });
  const [registering, setRegistering] = useState(false);
  const [isFull, setIsFull] = useState(false);
  const [platformGst, setPlatformGst] = useState(2.7); // Default to 2.7% if not found
  const [shareFeedback, setShareFeedback] = useState("");
  const [saved, setSaved] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [alertModalMessage, setAlertModalMessage] = useState("");
  const [statusType, setStatusType] = useState("");
  const [themeColor, setThemeColor] = useState("#3D2D26");
  const [formData, setFormData] = useState({});
  const [validationErrors, setValidationErrors] = useState({});
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamEmails, setTeamEmails] = useState([]);
  const [discoveryResults, setDiscoveryResults] = useState({}); // { index: { user, error, loading } }
  const [activeSearch, setActiveSearch] = useState(null); // tracking current debounced timeout
  const [pageExiting, setPageExiting] = useState(false);
  const [selectedMembership, setSelectedMembership] = useState(null);
  const [selectedServices, setSelectedServices] = useState([]);
  const [showCouponField, setShowCouponField] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  const currentTeamSizeMin = selectedMembership?.minTeamSize || event?.teamSizeMin || 1;
  const currentTeamSizeMax = selectedMembership?.maxTeamSize || event?.teamSizeMax || 4;
  // How many total members (including the registrant) the user has chosen for their team.
  // Starts unset so we can default it to currentTeamSizeMin once the event/membership loads.
  const [teamSize, setTeamSize] = useState(null);
  const [timeLeft, setTimeLeft] = useState("");
  const [subEvents, setSubEvents] = useState([]);
  const [parentEvent, setParentEvent] = useState(null);
  const [userGlobalRegistrations, setUserGlobalRegistrations] = useState([]);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        try {
          const userRegSnap = await getDocs(collection(db, "users", user.uid, "registrations"));
          setUserGlobalRegistrations(userRegSnap.docs.map(doc => doc.data().eventId));
        } catch (e) {
          console.error("Failed to fetch user global registrations:", e);
        }
      } else {
        setUserGlobalRegistrations([]);
      }
    });
    return () => unsubscribe();
  }, []);
  // Recovery UI State
  const [recoveryOrderId, setRecoveryOrderId] = useState(null);
  const [isRecovering, setIsRecovering] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showRegistrationToast, setShowRegistrationToast] = useState(false);
  const [feedbackAnswers, setFeedbackAnswers] = useState({});
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const [isDailyActive, setIsDailyActive] = useState(false);
  const [todayKey, setTodayKey] = useState("");
  const [openSelectId, setOpenSelectId] = useState(null);

  // Check for daily feedback activity
  useEffect(() => {
    if (event && isRegistered) {
      // Use local date (IST) for accurate daily feedback slots
      const localToday = new Date();
      const today = localToday.toLocaleDateString('en-CA'); // YYYY-MM-DD
      setTodayKey(today);

      const slots = event.feedback_config?.slots || {};
      if (slots[today]?.enabled) {
        setIsDailyActive(true);
      } else {
        setIsDailyActive(false);
      }
    }
  }, [event, isRegistered]);

  const baseUrl = import.meta.env.VITE_API_URL || "";

  const handleVerifyPayment = async () => {
    if (!recoveryOrderId) return;
    setIsRecovering(true);
    try {
      setStatusMessage("Checking payment status with bank...");
      setStatusType("");
      const verifyPayment = httpsCallable(functions, 'verifyPayment');
      const res = await verifyPayment({ order_id: recoveryOrderId });
      if (res.data.success) {
        setStatusMessage("Payment verified! Your ticket is confirmed.");
        setStatusType("success");
        setRecoveryOrderId(null);
        setTimeout(() => window.location.reload(), 2000);
      } else {
        setStatusMessage(`Payment status: ${res.data.status}. If money deducted, wait a bit or contact support.`);
        setStatusType("error");
      }
    } catch (err) {
      setStatusMessage("Verification failed. Please try again later.");
      setStatusType("error");
      console.error(err);
    } finally {
      setIsRecovering(false);
    }
  };

  const handleSaveMissingDetails = async () => {
    setValidationErrors({});
    let hasErrors = false;
    let newErrors = {};

    // Validate custom questions
    for (const q of (event.customQuestions || [])) {
      if (q.required) {
        // Skip validation if this question is hidden for the selected membership tier
        if (q.visibleFor && q.visibleFor !== 'all') {
          const allowed = Array.isArray(q.visibleFor) ? q.visibleFor : [q.visibleFor];
          const currentId = selectedMembership?.id || 'standard';
          if (!allowed.includes(currentId)) continue;
        }

        if (q.dependsOn) {
          const parentAns = formData[`custom_${q.dependsOn}`] || formData[q.dependsOn];
          if (parentAns !== q.triggerValue) continue;
        }
        
        const ans = formData[`custom_${q.id}`];
        if (!ans || (Array.isArray(ans) && ans.length === 0)) {
          newErrors[`custom_${q.id}`] = `Please answer: ${q.text}`;
          hasErrors = true;
        }
      }
    }

    if (event.foodEnabled && !userRegistration?.foodChoice && !formData.foodChoice) {
      newErrors.foodChoice = "Please select a Meal Choice.";
      hasErrors = true;
    }

    if (event.vehicleEnabled && !userRegistration?.vehicleEntry && !formData.vehicleEntry) {
      newErrors.vehicleEntry = "Please select a Parking Access option.";
      hasErrors = true;
    }

    if (hasErrors) {
      setValidationErrors(newErrors);
      setTimeout(() => {
        const errorElement = document.querySelector('.field-error');
        if (errorElement) errorElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
      return;
    }

    setRegistering(true);
    try {
      const uid = auth.currentUser?.uid;
      const regId = `${uid}_${eventId}`;
      
      const { doc, setDoc, serverTimestamp } = await import("firebase/firestore");
      const regRef = doc(db, "registrations", regId);
      const userSubRegRef = doc(db, "users", uid, "registrations", regId);
      const savePayload = {
        registration_data: formData,
        formData: formData,
        membershipType: selectedMembership?.label || 'Standard Public',
        membershipId: selectedMembership?.id || 'standard',
        foodChoice: formData.foodChoice || userRegistration?.foodChoice || null,
        vehicleEntry: formData.vehicleEntry || userRegistration?.vehicleEntry || null,
        last_updated: serverTimestamp()
      };
      await Promise.all([
        setDoc(regRef, savePayload, { merge: true }).catch(e => console.warn("regRef save failed", e)),
        setDoc(userSubRegRef, savePayload, { merge: true }).catch(e => console.warn("userSubRegRef save failed", e))
      ]);

      if (uid) {
        sessionStorage.removeItem(`my_events_cache_v5_${uid}`);
        sessionStorage.removeItem(`my_events_cache_v4_${uid}`);
      }
      alert("Ticket details saved successfully!");
      navigate('/my-events');
    } catch (err) {
      console.error("Failed to save missing ticket details:", err);
      alert("Failed to save details. Please try again.");
    } finally {
      setRegistering(false);
    }
  };

  // Sync couponInput and validation messages when formData.couponCode changes (e.g. from backend or initialization)
  useEffect(() => {
    if (formData.couponCode) {
      setCouponInput(formData.couponCode);
      const code = formData.couponCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      const couponsList = event?.coupons || [];
      const matchedCoupon = couponsList.find(c => c.code?.trim().toUpperCase() === code);
      if (matchedCoupon && matchedCoupon.active !== false) {
        let details = "";
        if (matchedCoupon.discountType === 'percentage') {
          details = ` ${matchedCoupon.discountValue}% discount applied!`;
        } else {
          details = ` Flat ₹${matchedCoupon.discountValue} discount applied!`;
        }
        setCouponSuccess(details);
        setCouponError("");
      }
    } else {
      // Only reset the input if it matched the previous couponCode so we don't clear ongoing typing
      if (couponInput === formData.couponCode) {
        setCouponInput("");
      }
      setCouponSuccess("");
    }
  }, [formData.couponCode, event?.coupons]);

  const handleCouponInputChange = (val) => {
    setCouponInput(val);
  };

  const handleApplyCoupon = (inputCode) => {
    const code = (inputCode !== undefined ? inputCode : couponInput || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code) {
      setCouponError("Please enter a coupon code");
      setCouponSuccess("");
      if (formData.couponCode) {
        setFormData(prev => {
          const next = { ...prev };
          delete next.couponCode;
          return next;
        });
      }
      return;
    }

    if (!event) return;

    const couponsList = event.coupons || [];
    const matchedCoupon = couponsList.find(c => c.code?.trim().toUpperCase() === code);

    if (!matchedCoupon) {
      setCouponError("Invalid coupon code");
      setCouponSuccess("");
      if (formData.couponCode) {
        setFormData(prev => {
          const next = { ...prev };
          delete next.couponCode;
          return next;
        });
      }
      return;
    }

    if (matchedCoupon.active === false) {
      setCouponError("Coupon code is inactive");
      setCouponSuccess("");
      if (formData.couponCode) {
        setFormData(prev => {
          const next = { ...prev };
          delete next.couponCode;
          return next;
        });
      }
      return;
    }

    if (matchedCoupon.maxUses && (matchedCoupon.usesCount || 0) >= matchedCoupon.maxUses) {
      setCouponError("Coupon redemption limit reached");
      setCouponSuccess("");
      if (formData.couponCode) {
        setFormData(prev => {
          const next = { ...prev };
          delete next.couponCode;
          return next;
        });
      }
      return;
    }

    // Success!
    let details = "";
    if (matchedCoupon.discountType === 'percentage') {
      details = ` ${matchedCoupon.discountValue}% discount applied!`;
    } else {
      details = ` Flat ₹${matchedCoupon.discountValue} discount applied!`;
    }

    setCouponSuccess(details);
    setCouponError("");
    setFormData(prev => ({ ...prev, couponCode: code }));
  };

  // ── Smart Coupon Validation Hook ──
  const couponValidation = React.useMemo(() => {
    const code = formData.couponCode?.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code || !event) return { isValid: false, message: "" };

    const couponsList = event.coupons || [];
    const matchedCoupon = couponsList.find(c => c.code?.trim().toUpperCase() === code);

    if (!matchedCoupon) {
      return { isValid: false, message: " Invalid coupon code" };
    }

    if (matchedCoupon.active === false) {
      return { isValid: false, message: " Coupon code is inactive" };
    }

    if (matchedCoupon.maxUses && (matchedCoupon.usesCount || 0) >= matchedCoupon.maxUses) {
      return { isValid: false, message: " Coupon redemption limit reached" };
    }

    // Success!
    let details = "";
    if (matchedCoupon.discountType === 'percentage') {
      details = ` ${matchedCoupon.discountValue}% discount applied!`;
    } else {
      details = ` Flat ₹${matchedCoupon.discountValue} discount applied!`;
    }

    return {
      isValid: true,
      coupon: matchedCoupon,
      message: details
    };
  }, [event, formData.couponCode]);

  // ── Smart Dynamic Pricing Hook (MUST BE AT THE TOP) ──
  const isPaidEvent = React.useMemo(() => {
    return Boolean(
      event && (
        event.isPaidEvent === true ||
        event.is_paid === true ||
        cleanPrice(event.eventFee) > 0 ||
        cleanPrice(event.price) > 0 ||
        (Array.isArray(event.membershipPricing) && event.membershipPricing.some(t => cleanPrice(t.price) > 0)) ||
        (Array.isArray(event.membershipTiers) && event.membershipTiers.some(t => cleanPrice(t.price) > 0))
      )
    );
  }, [event]);

  const baseTotalPayable = React.useMemo(() => {
    if (!event) return 0;

    let total = 0;
    if (isPaidEvent) {
      // Starting base price: Selected Membership OR Standard Fee (if enabled)
      if (selectedMembership) {
        total = cleanPrice(selectedMembership.price);
      } else if (event.enableStandardTicket !== false) {
        // Priority: eventFee (new) -> price (legacy)
        total = cleanPrice(event.eventFee !== undefined ? event.eventFee : event.price);
      }

      (event.customQuestions || []).forEach(q => {
        // Skip questions that are hidden by membership tier
        if (q.visibleFor && q.visibleFor !== 'all') {
          const allowed = Array.isArray(q.visibleFor) ? q.visibleFor : [q.visibleFor];
          const currentId = selectedMembership ? selectedMembership.id : 'standard';
          if (!allowed.includes(currentId)) return;
        }

        // Skip questions that are hidden by conditional smart logic
        if (q.dependsOn) {
          const parentAnswer = formData[`custom_${q.dependsOn}`] || formData[q.dependsOn];
          if (parentAnswer !== q.triggerValue) return;
        }

        const answer = formData[`custom_${q.id}`];
        if (!answer || !q.optionsWithPricing) return;

        if (q.type === 'multi-select' && Array.isArray(answer)) {
          answer.forEach(selectedLabel => {
            const opt = q.optionsWithPricing.find(p => p.label?.trim().toLowerCase() === selectedLabel?.trim().toLowerCase());
            if (opt?.price) total += cleanPrice(opt.price);
          });
        } else {
          const selectedOption = q.optionsWithPricing.find(opt => opt.label?.trim().toLowerCase() === answer?.trim().toLowerCase());
          if (selectedOption?.price) {
            total += cleanPrice(selectedOption.price);
          }
        }
      });
    }

    // Event Services add-ons (Certificate, Food Coupon, Parking Pass, Event Kit)
    if (selectedServices && selectedServices.length > 0) {
      selectedServices.forEach(service => {
        total += SERVICE_PRICES[service] || 0;
      });
    }

    return total;
  }, [event, isPaidEvent, formData, selectedMembership, selectedServices]);

  const totalPayable = React.useMemo(() => {
    let total = baseTotalPayable;

    // Apply Coupon Discount
    if (couponValidation.isValid && couponValidation.coupon) {
      const c = couponValidation.coupon;
      if (c.discountType === 'percentage') {
        const discountAmount = (total * cleanPrice(c.discountValue)) / 100;
        total = Math.max(0, total - discountAmount);
      } else if (c.discountType === 'flat') {
        total = Math.max(0, total - cleanPrice(c.discountValue));
      }
    }

    // APPLY GLOBAL PLATFORM GST
    if (total <= 0) return 0; // Strictly free

    const gstAmount = (total * (platformGst / 100));
    return total + gstAmount;
  }, [baseTotalPayable, platformGst, couponValidation]);

  /* ── Cinematic exit helper ── */
  const exitNavigate = (path, opts) => {
    setPageExiting(true);
    setTimeout(() => navigate(path, opts), 340);
  };
  const [requiresFestTicket, setRequiresFestTicket] = useState(false);

  /* ── 1. Fetch event + check registration ── */
  useEffect(() => {
    if (!eventId) { setError("No event specified."); setLoading(false); return; }

    const fetchAllData = async () => {
      setLoading(true);
      try {
        // AUTH GUARD: Strictly ensure user is logged in
        const getCurrentUser = () =>
          new Promise(resolve => {
            const unsub = auth.onAuthStateChanged(user => { unsub(); resolve(user); });
          });

        const firebaseUser = auth.currentUser || await getCurrentUser();
        if (!firebaseUser) {
          console.warn("Auth Guard: Unauthorized access attempt. Redirecting to register.");
          navigate(`/register?redirect=/event/register?event=${eventId}`);
          return;
        }

        let eventSnap = await getDoc(doc(db, "events", eventId));
        let isFest = false;
        if (!eventSnap.exists()) {
          eventSnap = await getDoc(doc(db, "fests", eventId));
          isFest = eventSnap.exists();
        }
        if (!eventSnap.exists()) throw new Error("Event not found");

        const eventData = { ...previewEvent, ...eventSnap.data(), id: eventSnap.id, isFestDoc: isFest };
        setEvent(eventData);

        // FETCH SUB-EVENTS (Top-Down & Bottom-Up)
        const subEventsMap = new Map();
        
        // 1. Fetch by explicit subEventIds (Top-Down)
        if (eventData.subEventIds && eventData.subEventIds.length > 0) {
          for (let i = 0; i < eventData.subEventIds.length; i += 10) {
            const chunk = eventData.subEventIds.slice(i, i + 10);
            const subEventsQuery = query(collection(db, "events"), where("__name__", "in", chunk), where("status", "in", ["Active", "approved"]));
            const subEventsSnap = await getDocs(subEventsQuery);
            subEventsSnap.docs.forEach(doc => subEventsMap.set(doc.id, { id: doc.id, ...doc.data() }));
          }
        }
        
        // 2. Fetch by parentEventId (Bottom-Up) - Catches admin-created sub-events not in the array
        const childEventsQuery = query(collection(db, "events"), where("parentEventId", "==", eventData.id), where("status", "in", ["Active", "approved"]));
        const childEventsSnap = await getDocs(childEventsQuery);
        childEventsSnap.docs.forEach(doc => {
          if (!subEventsMap.has(doc.id)) {
            subEventsMap.set(doc.id, { id: doc.id, ...doc.data() });
          }
        });

        const subEventsList = Array.from(subEventsMap.values());
        
        // Sort: explicit IDs first (in their original order), then the rest
        subEventsList.sort((a, b) => {
          const indexA = eventData.subEventIds ? eventData.subEventIds.indexOf(a.id) : -1;
          const indexB = eventData.subEventIds ? eventData.subEventIds.indexOf(b.id) : -1;
          if (indexA !== -1 && indexB !== -1) return indexA - indexB;
          if (indexA !== -1) return -1;
          if (indexB !== -1) return 1;
          return 0; // Both are not in the array, leave as is
        });
        
        setSubEvents(subEventsList);

        // FETCH PARENT EVENT (If this is a Sub-Event)
        if (eventData.is_sub_event && eventData.parentEventId) {
          try {
            let parentSnap = await getDoc(doc(db, "events", eventData.parentEventId));
            if (!parentSnap.exists()) {
              parentSnap = await getDoc(doc(db, "fests", eventData.parentEventId));
            }
              const pData = parentSnap.data();
              setParentEvent({ id: parentSnap.id, ...pData });
              
              // Only enforce parent fest pass if the parent fest is an All-Access Fest Pass
              const isAllAccessPassFest = pData.festPricingModel === 'all_access' || pData.requiresFestTicket === true || pData.isFestPass === true;
              if (isAllAccessPassFest) {
                const regSnap = await getDoc(doc(db, "registrations", `${firebaseUser.uid}_${eventData.parentEventId}`));
                const regData = regSnap.exists() ? regSnap.data() : null;
                if (!(regData && (regData.paid || regData.status === 'approved' || regData.status === 'confirmed'))) {
                  setRequiresFestTicket(true);
                } else {
                  setRequiresFestTicket(false);
                }
              } else {
                setRequiresFestTicket(false);
              }
          } catch (pErr) {
            console.error("Failed to fetch parent event details", pErr);
          }
        } else {
          setParentEvent(null);
        }

        // FETCH GLOBAL GST CONFIG
        const configSnap = await getDoc(doc(db, "metadata", "global_config"));
        if (configSnap.exists() && configSnap.data().platform_gst !== undefined) {
          let liveGst = configSnap.data().platform_gst;
          if (liveGst === 3.5 || liveGst === 18) {
            liveGst = 2.7;
            setDoc(doc(db, "metadata", "global_config"), { platform_gst: 2.7 }, { merge: true }).catch(() => {});
          }
          setPlatformGst(liveGst);
        } else {
          setPlatformGst(2.7);
        }

        // SMART AUTO-SELECT
        const initialFormData = {};

        // 1. If standard ticket is disabled, auto-select the first membership tier
        if (eventData.enableStandardTicket === false && eventData.membershipPricing?.length > 0) {
          setSelectedMembership(eventData.membershipPricing[0]);
        }

        // 2. If a question has only 1 option, select it by default
        (eventData.customQuestions || []).forEach(q => {
          if (q.type === 'dropdown' || q.type === 'multi-select') {
            const options = (q.options || "").split(",").map(o => o.trim()).filter(o => o !== "");
            if (options.length === 1) {
              initialFormData[`custom_${q.id}`] = q.type === 'multi-select' ? [options[0]] : options[0];
            }
          }
        });
        setFormData(prev => ({ ...initialFormData, ...prev }));

        if (eventData.capacity && (eventData.registrationsCount || 0) >= eventData.capacity)
          setIsFull(true);

        const storedUser = localStorage.getItem('user');

        if (firebaseUser) {
          try {
            const { doc, getDoc, updateDoc } = await import("firebase/firestore");
            const liveUserSnap = await getDoc(doc(db, "users", firebaseUser.uid));
            const liveUserData = liveUserSnap.exists() ? liveUserSnap.data() : null;
            if (liveUserData) {
              setUserProfile(liveUserData);
            } else if (storedUser) {
              setUserProfile(JSON.parse(storedUser));
            }
          } catch (e) {
            console.warn("Could not load live user profile in useEffect:", e);
          }
        }

        if (firebaseUser && storedUser) {
          try {
            const userData = JSON.parse(storedUser);
            const uid = firebaseUser.uid || userData.uid || userData.id;
            const currentUserEmail = firebaseUser?.email || userData?.email || "";

            // ADVERSARIAL FIX: Prevent registration if profile is incomplete or missing academic details in Firestore
            const { doc, getDoc, updateDoc } = await import("firebase/firestore");
            const liveUserSnap = await getDoc(doc(db, "users", uid));
            const liveUserData = liveUserSnap.exists() ? liveUserSnap.data() : null;

            if (liveUserData) {
              setUserProfile(liveUserData);
            } else {
              setUserProfile(userData);
            }

            if (liveUserData && liveUserData.role?.toLowerCase() !== 'master') {
              let decryptedRollNo = liveUserData.roll_no || "";
              let decryptedBranch = liveUserData.branch || "";
              let decryptedPhone = liveUserData.phone || "";
              let decryptedJobTitle = liveUserData.job_title || liveUserData.title || liveUserData.designation || "";
              let decryptedCompany = liveUserData.company || "";
              let decryptedInstitute = liveUserData.institute || liveUserData.institute_name || liveUserData.university || "";

              try {
                if (DataCipher) {
                  decryptedRollNo = await DataCipher.decrypt(decryptedRollNo);
                  decryptedBranch = await DataCipher.decrypt(decryptedBranch);
                  decryptedPhone = await DataCipher.decrypt(decryptedPhone);
                  decryptedJobTitle = await DataCipher.decrypt(decryptedJobTitle);
                  decryptedCompany = await DataCipher.decrypt(decryptedCompany);
                  decryptedInstitute = await DataCipher.decrypt(decryptedInstitute);
                }
              } catch (decErr) {
                console.warn("Field decryption notice in EventRegistration:", decErr);
              }

              const role = (liveUserData.role || 'student').toLowerCase();
              const isStudent = role === 'student';
              
              const hasJobTitle = Boolean(decryptedJobTitle?.trim());
              const hasInstitute = Boolean(decryptedInstitute?.trim());

              const missingRollNo = (isStudent && !decryptedRollNo?.trim());
              const missingBranch = (isStudent && !decryptedBranch?.trim());
              const missingJobTitle = (!isStudent && !hasJobTitle);
              const missingCompany = (role === 'industry' && !decryptedCompany?.trim());
              const missingPhone = (!decryptedPhone?.trim());
              const missingInstitute = (role !== 'industry' && !hasInstitute);

              const isMissingDetails = missingRollNo || missingBranch || missingJobTitle || missingCompany || missingPhone || missingInstitute;

              if (isMissingDetails || !liveUserData.setup_completed) {
                console.warn("Registration Denied: Profile Setup Incomplete or missing details for UID", uid);
                console.log("Missing Details Debug ->", { role, missingRollNo, missingBranch, missingJobTitle, missingCompany, missingPhone, missingInstitute, setup_completed: liveUserData.setup_completed });
                const missingText = isStudent 
                  ? "missing Roll Number, Branch, Phone, or College details" 
                  : role === 'industry' 
                    ? "missing Phone, Organization, Designation, or Company details" 
                    : "missing Phone, Organization, or Designation details";
                alert(`Wait! Your profile is incomplete (${missingText}). Please complete your profile details first.`);
                
                exitNavigate('/'); // Redirect to home where the stepper will trigger
                return;
              }
            }

            if (uid) {
              const regId = `${uid}_${eventId}`;
              const unsubReg = onSnapshot(doc(db, "registrations", regId), async (regDoc) => {
                if (regDoc.exists()) {
                  const data = regDoc.data();
                  const isPaidTx = Boolean(
                    data.paid === true ||
                    data.paymentStatus === 'Success' ||
                    data.paymentStatus === 'PAID' ||
                    data.paymentStatus === 'captured' ||
                    data.paymentStatus === 'authorized' ||
                    (data.paymentId && data.paymentId !== 'FREE_EVENT' && data.paymentId !== 'free')
                  );
                  if (data.status !== 'payment_pending' || isPaidTx) {
                    setIsRegistered(true);
                    setUserRegistration({ id: regDoc.id, ...data, paid: isPaidTx || data.paid });
                    return;
                  }
                }
                
                // Fallback 1: Check users/{uid}/registrations subcollection
                try {
                  const subSnap = await getDocs(query(collection(db, "users", uid, "registrations"), where("eventId", "==", eventId)));
                  if (!subSnap.empty) {
                    const subData = subSnap.docs[0].data();
                    if (subData.status !== 'payment_pending' || subData.paid) {
                      setIsRegistered(true);
                      setUserRegistration({ id: subSnap.docs[0].id, ...subData });
                      return;
                    }
                  }
                } catch(e) {}

                // Fallback 2: Check global registrations by email or userId
                if (currentUserEmail) {
                  try {
                    const emailSnap = await getDocs(query(collection(db, "registrations"), where("eventId", "==", eventId), where("email", "==", currentUserEmail.toLowerCase())));
                    if (!emailSnap.empty) {
                      const emailData = emailSnap.docs[0].data();
                      if (emailData.status !== 'payment_pending' || emailData.paid) {
                        setIsRegistered(true);
                        setUserRegistration({ id: emailSnap.docs[0].id, ...emailData });
                        return;
                      }
                    }
                  } catch(e) {}
                }

                setIsRegistered(false);
                setUserRegistration(null);
              }, (err) => {
                console.error("Registration Snapshot Error:", err);
                if (err.code === 'permission-denied') {
                  console.warn("Permission denied for registration check. User may be between sessions.");
                }
              });

              return () => {
                unsubReg();
              };
            }
          } catch (e) { console.error("Registration check error:", e); }
        }
      } catch (err) {
        console.error("Data fetch error:", err);
        setError("Failed to load event details.");
      } finally { setLoading(false); }
    };

    const cleanup = fetchAllData();
    return () => {
      cleanup.then(unsub => {
        if (typeof unsub === 'function') unsub();
      }).catch(e => console.error(e));
    };
  }, [eventId, previewEvent]);

  /* ── 1.5 Registration Deadline Countdown ── */
  useEffect(() => {
    const deadlineStr = event?.registrationDeadline || event?.deadline;
    if (!deadlineStr) return;

    const updateTimer = () => {
      let deadline;
      if (deadlineStr?.seconds) {
        deadline = deadlineStr.seconds * 1000;
      } else {
        deadline = new Date(deadlineStr).getTime();
      }

      const now = new Date().getTime();
      const diff = deadline - now;

      if (isNaN(deadline)) {
        setTimeLeft("");
        return;
      }

      if (diff <= 0) {
        setTimeLeft("REGISTRATION CLOSED");
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      if (days > 0) {
        setTimeLeft(`REGISTRATION ENDS IN ${days}d ${hours}h ${minutes}m`);
      } else {
        setTimeLeft(`REGISTRATION ENDS IN ${hours}h ${minutes}m ${seconds}s`);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [event?.registrationDeadline, event?.deadline]);

  /* ── 1.6 Team size — default + clamp to the current min/max range ── */
  useEffect(() => {
    if (event?.registrationType !== 'team') return;
    setTeamSize(prev => {
      // No real choice to make (fixed team size) — just set it, no picker needed.
      if (currentTeamSizeMax === currentTeamSizeMin) return currentTeamSizeMin;
      // A real range exists — leave it unset until the user actively picks a size,
      // unless they'd already picked one that's still valid for the new range.
      if (prev === null) return null;
      if (prev < currentTeamSizeMin) return currentTeamSizeMin;
      if (prev > currentTeamSizeMax) return currentTeamSizeMax;
      return prev;
    });
  }, [event?.registrationType, currentTeamSizeMin, currentTeamSizeMax]);

  // When the chosen team size shrinks, drop any member emails/verification results
  // beyond the new slot count so stale data can't sneak into submission.
  useEffect(() => {
    if (teamSize === null) return;
    const slotCount = teamSize - 1;
    setTeamEmails(prev => (prev.length > slotCount ? prev.slice(0, slotCount) : prev));
    setDiscoveryResults(prev => {
      const stale = Object.keys(prev).some(k => Number(k) >= slotCount);
      if (!stale) return prev;
      const next = {};
      Object.keys(prev).forEach(k => { if (Number(k) < slotCount) next[k] = prev[k]; });
      return next;
    });
  }, [teamSize]);

  /* ── 2. Auto-clear feedback banners ── */
  useEffect(() => {
    if (!shareFeedback) return;
    const t = window.setTimeout(() => setShareFeedback(""), 2000);
    return () => window.clearTimeout(t);
  }, [shareFeedback]);

  useEffect(() => {
    if (!statusMessage) return;
    const t = window.setTimeout(() => setStatusMessage(""), 2500);
    return () => window.clearTimeout(t);
  }, [statusMessage]);

  /* ── 3. Saved-events sync ── */
  useEffect(() => {
    if (!eventId) return;
    const s = JSON.parse(localStorage.getItem("saved_events") || "[]");
    setSaved(s.includes(eventId));
  }, [eventId]);

  /* ── 4. Cinematic Scroll Engine ── */
  useEffect(() => {
    const sections = document.querySelectorAll(".section:not(.registration-status-success)");
    const ticket = document.querySelector(".ticket-card");

    const progress = document.createElement("div");
    progress.className = "scroll-progress";
    document.body.appendChild(progress);

    const handleScroll = () => {
      const trigger = window.innerHeight * 0.75;
      const scrollY = window.scrollY;

      // Reveal sections
      sections.forEach((sec) => {
        const rect = sec.getBoundingClientRect();
        if (rect.top < trigger) {
          sec.classList.add("active-step");
        } else {
          sec.classList.remove("active-step");
        }
      });

      // Scroll progress
      const h = document.documentElement;
      const maxScroll = h.scrollHeight - h.clientHeight;
      const scrolled = maxScroll > 0 ? (h.scrollTop / maxScroll) * 100 : 0;
      progress.style.width = scrolled + "%";
    };

    window.addEventListener("scroll", handleScroll);
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
      progress.remove();
    };
  }, [event]);

  /* ── 4b. GSAP Cinematic Scroll Layer ── */
  useCinematicScroll(event);

  /* ── 5. Extract dominant colour from poster ── */
  useEffect(() => {
    if (!event) return;
    const url = getEventImageUrl(event, baseUrl);
    if (!url) return;

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.src = url;
    img.onload = async () => {
      try {
        const color = await getColor(img);
        if (!color || cancelled) return;
        const [r, g, b] = color;
        const colorStr = `rgb(${r}, ${g}, ${b})`;
        setThemeColor(colorStr);

        // Set browser status bar color for mobile
        let meta = document.querySelector('meta[name="theme-color"]');
        if (!meta) {
          meta = document.createElement('meta');
          meta.name = "theme-color";
          document.getElementsByTagName('head')[0].appendChild(meta);
        }
        meta.content = colorStr;

      } catch { /* keep default */ }
    };
    img.onerror = () => { if (!cancelled) setThemeColor("#3D2D26"); };
    return () => { cancelled = true; img.onload = null; img.onerror = null; };
  }, [event, baseUrl]);

  /* ── Handlers ── */
  // Recursively finds all dependent custom question IDs that should be reset/cleared
  // when a question's value changes
  const getDependentQuestionIdsToClear = (parentQId, newParentValue, questions) => {
    const idsToClear = [];
    const checkTree = (pId, pVal) => {
      (questions || []).forEach(q => {
        if (String(q.dependsOn) === String(pId)) {
          if (pVal !== q.triggerValue) {
            idsToClear.push(q.id);
            // Recursively clear any questions that depended on this newly hidden question
            checkTree(q.id, undefined);
          }
        }
      });
    };
    checkTree(parentQId, newParentValue);
    return idsToClear;
  };

  const handleInputChange = (id, value) => {
    // If a custom question answer changed, clear values and errors for any questions
    // that depended on this question and whose trigger condition is now false.
    let dependentIdsToClear = [];
    if (id.startsWith('custom_') && event?.customQuestions?.length > 0) {
      const parentQId = id.replace(/^custom_/, '').replace(/_other$/, '');
      dependentIdsToClear = getDependentQuestionIdsToClear(parentQId, value, event.customQuestions);
    }

    setFormData(prev => {
      const next = { ...prev, [id]: value };
      if (dependentIdsToClear.length > 0) {
        dependentIdsToClear.forEach(childId => {
          delete next[`custom_${childId}`];
          delete next[`custom_${childId}_other`];
          delete next[`${childId}`];
          delete next[`${childId}_other`];
        });
      }
      return next;
    });

    // Clear this field's error the moment the person edits it, and clear errors of newly hidden dependents
    setValidationErrors(prev => {
      const next = { ...prev };
      delete next[id];
      if (dependentIdsToClear.length > 0) {
        dependentIdsToClear.forEach(childId => {
          delete next[`custom_${childId}`];
          delete next[`custom_${childId}_other`];
        });
      }
      return next;
    });
  };

  const handleEmailChange = (i, value) => {
    const next = [...teamEmails];
    next[i] = value;
    setTeamEmails(next);

    // Clear any previous verification result for this index when user changes input
    if (discoveryResults[i]) {
      setDiscoveryResults(prev => ({ ...prev, [i]: null }));
    }
  };

  const handleVerifyMember = async (i) => {
    const value = teamEmails[i] || '';
    if (!value.trim()) {
      alert("Please enter a registered email or Roll Number to verify.");
      return;
    }

    setDiscoveryResults(prev => ({ ...prev, [i]: { loading: true } }));

    try {
      const emailQuery = query(collection(db, "users"), where("email", "==", value.trim().toLowerCase()));
      const rollQuery = query(collection(db, "users"), where("roll_no", "==", value.trim().toUpperCase()));

      const [eSnap, rSnap] = await Promise.all([getDocs(emailQuery), getDocs(rollQuery)]);

      if (eSnap.empty && rSnap.empty) {
        if (value.includes('@') && value.includes('.')) {
          setDiscoveryResults(prev => ({ ...prev, [i]: { error: "No account found.", loading: false } }));
        } else {
          setDiscoveryResults(prev => ({ ...prev, [i]: { error: "No account found. Try registered email.", loading: false } }));
        }
      } else {
        const doc = !eSnap.empty ? eSnap.docs[0] : rSnap.docs[0];
        const mData = doc.data();
        setDiscoveryResults(prev => ({ ...prev, [i]: { user: { ...mData, uid: doc.id }, loading: false } }));
      }
    } catch (err) {
      setDiscoveryResults(prev => ({ ...prev, [i]: { error: "Search failed. Try again.", loading: false } }));
    }
  };

  const selectSuggestedUser = (i, user) => {
    const next = [...teamEmails];
    next[i] = user.email;
    setTeamEmails(next);
    setDiscoveryResults(prev => ({ ...prev, [i]: { user, loading: false, selected: true } }));
  };

  const handleShare = async () => {
    try {
      const shareUrl = `https://hubverse.in/event/register?event=${eventId}`;
      if (navigator.share) {
        await navigator.share({ title: event?.title || "Hubverse Event", url: shareUrl });
        setShareFeedback("Shared"); return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setShareFeedback("Copied ✓");
    } catch { setShareFeedback("Unavailable"); }
  };

  const handleSave = () => {
    if (!eventId) return;
    const key = "saved_events";
    const current = JSON.parse(localStorage.getItem(key) || "[]");
    const next = current.includes(eventId)
      ? current.filter(id => id !== eventId)
      : [...current, eventId];
    localStorage.setItem(key, JSON.stringify(next));
    setSaved(next.includes(eventId));
  };

  const handleDownloadInvoice = () => {
    if (!event) return;
    const storedUser = localStorage.getItem('user');
    const userData = storedUser ? JSON.parse(storedUser) : {};
    const regData = userRegistration || {};
    const registration = {
      id: regData.id || `${auth.currentUser?.uid || userData.uid || userData.id}_${eventId}`,
      name: userData.name || regData.name || "Member",
      email: userData.email || regData.email || "",
      registration_data: regData.registration_data || regData.formData || formData,
      paid: regData.paid || event.paid,
      finalPrice: regData.finalPrice || regData.amount || totalPayable || 0,
      paymentId: regData.paymentId || null,
      membershipType: regData.membershipType || selectedMembership?.label || selectedMembership?.name || 'Standard'
    };
    generateInvoice(registration, event);
  };

  const toggleService = (service) => {
    setSelectedServices((prev) =>
      prev.includes(service)
        ? prev.filter((item) => item !== service)
        : [...prev, service]
    );
  };

  /* ── Register ── */
  const handleRegister = async () => {
    if (!event) return;

    if (!!event.registrationClosed || timeLeft === 'REGISTRATION CLOSED') {
      setAlertModalMessage("Registration for this event is closed.");
      return;
    }

    if (!localStorage.getItem('token')) {
      alert("Please login to register for this event.");
      navigate(`/login?redirect=/event/register?event=${eventId}`);
      return;
    }

    setValidationErrors({});
    let hasErrors = false;
    let newErrors = {};

    // Required field validation
    for (const field of (event.registration_fields || [])) {
      if (field.required && !formData[field.id]) {
        newErrors[field.id] = `Please fill out ${field.label}`;
        hasErrors = true;
      }
    }
    for (const q of (event.customQuestions || [])) {
      // Only validate custom questions if they are visible for the selected membership
      const isVisible = !q.visibleFor || q.visibleFor === 'all' ||
        (Array.isArray(q.visibleFor)
          ? (q.visibleFor.includes('standard') && !selectedMembership) || (selectedMembership && q.visibleFor.includes(selectedMembership.id))
          : (q.visibleFor === 'standard' && !selectedMembership) || (selectedMembership && q.visibleFor === selectedMembership.id)
        );

      // Only validate custom questions if conditional smart logic is satisfied
      let isVisibleByCondition = true;
      if (q.dependsOn) {
        const parentAnswer = formData[`custom_${q.dependsOn}`] || formData[q.dependsOn];
        if (parentAnswer !== q.triggerValue) {
          isVisibleByCondition = false;
        }
      }

      if (isVisible && isVisibleByCondition && q.required) {
        if (!formData[`custom_${q.id}`] || (Array.isArray(formData[`custom_${q.id}`]) && formData[`custom_${q.id}`].length === 0)) {
          newErrors[`custom_${q.id}`] = `Please fill out: ${q.text || q.question}`;
          hasErrors = true;
        } else if ((formData[`custom_${q.id}`] === 'Other' || formData[`custom_${q.id}`] === 'Others') && !formData[`custom_${q.id}_other`]) {
          newErrors[`custom_${q.id}_other`] = `Please specify your answer for: ${q.text || q.question}`;
          hasErrors = true;
        }
      }
    }

    // Validate Membership Verification Question
    if (selectedMembership?.verificationQuestion && !formData[`membership_verify_${selectedMembership.id}`]) {
      newErrors[`membership_verify_${selectedMembership.id}`] = `Please provide: ${selectedMembership.verificationQuestion}`;
      hasErrors = true;
    }

    const validEmails = teamEmails.filter(e => e.trim() !== "");
    if (event.registrationType === 'team') {
      if (!teamSize) {
        newErrors.teamSize = "Please choose how many teammates are on your team.";
        hasErrors = true;
      }
      if (!teamName.trim()) { 
        newErrors.teamName = "Please enter a Team Name."; 
        hasErrors = true; 
      }
      const requiredEmailCount = (teamSize || currentTeamSizeMin) - 1;
      if (validEmails.length < requiredEmailCount) {
        newErrors.teamSize = `Please add all ${requiredEmailCount} teammate email${requiredEmailCount === 1 ? '' : 's'} for your ${teamSize || currentTeamSizeMin}-member team.`;
        hasErrors = true; 
      }
      if (new Set(validEmails.map(e => e.toLowerCase().trim())).size !== validEmails.length) {
        newErrors.teamEmails = "Duplicate emails found in your team members list.";
        hasErrors = true; 
      }
    }

    if (hasErrors) {
      setValidationErrors(newErrors);
      setTimeout(() => {
        const errorElement = document.querySelector('.field-error');
        if (errorElement) errorElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
      return;
    }

    if (isRegistrationClosed || isSiblingLocked) return;

    // Enforce Audience Restrictions on Frontend before submitting
    const currentProfile = userProfile || JSON.parse(localStorage.getItem('user') || '{}');
    const eligibilityCheck = validateAudienceEligibility(currentProfile, event);
    if (!eligibilityCheck.eligible) {
      setStatusMessage(eligibilityCheck.reason);
      setStatusType("error");
      setAlertModalMessage(eligibilityCheck.reason);
      return;
    }

    let paymentInfo = null;
    setRegistering(true);
    try {
      const firebaseUser = auth.currentUser;
      const storedUser = localStorage.getItem('user');
      const userData = storedUser ? JSON.parse(storedUser) : null;

      // RELIABILITY FIX: Prefer authenticated Firebase UID over localStorage
      const uid = firebaseUser?.uid || userData?.uid || userData?.id;

      if (!uid) throw new Error("User session not found. Please login again.");
      if (firebaseUser && userData && firebaseUser.uid !== (userData.uid || userData.id)) {
        console.warn("Auth Mismatch detected. Correcting UID to authenticated user.");
      }

      // ADVERSARIAL PROTECTION: Registration Hardening
      const userEmail = userData.email?.toLowerCase().trim();

      // 1. Check if Lead is in members list
      if (validEmails.some(e => e.toLowerCase().trim() === userEmail)) {
        throw new Error("You are already the Team Lead! Please don't add yourself as a member.");
      }

      // Note: Team Name duplicate check is now handled SECURELY in the backend Cloud Function 
      // to prevent "Missing or insufficient permissions" errors on the frontend.

      // 3. Check if Lead is already registered
      const regId = `${uid}_${eventId}`;
      const regSnap = await getDoc(doc(db, "registrations", regId));
      if (regSnap.exists() && (regSnap.data().paid || regSnap.data().status === 'approved')) {
        throw new Error("You are already registered for this event! Check 'My Events' for your ticket.");
      }

      // 3.5 Check single sub-event registration limit (Backend validation)
      if (event.is_sub_event && parentEvent && parentEvent.subEventLimit === 'single') {
        const siblingIds = parentEvent.subEventIds?.filter(id => id !== event.id) || [];
        for (const sId of siblingIds) {
          const sRegSnap = await getDoc(doc(db, "registrations", `${uid}_${sId}`));
          if (sRegSnap.exists() && (sRegSnap.data().paid || sRegSnap.data().status === 'approved')) {
            throw new Error("You are already registered for another sub-event under this category. Multiple registrations are not allowed.");
          }
        }
      }

      // RAZORPAY INTEGRATION: Process payment ONLY for paid transactions
      if (totalPayable > 0 && isPaidEvent) {
        try {
          // BREADCRUMB: Create a pending record BEFORE payment
          const pendingRef = doc(db, 'registrations', regId);
          const encName = await DataCipher.encrypt(userData.name);
          await setDoc(pendingRef, {
            uid,
            eventId,
            status: 'payment_pending',
            paid: false,
            timestamp: serverTimestamp(),
            event_title: event.title || event.name,
            formData: { ...formData, name: encName } // Minimal PII
          }, { merge: true });

          paymentInfo = await PaymentService.processPayment({
            eventTitle: event.title || event.name,
            userName: userData.name,
            userEmail: userData.email,
            userPhone: formData.phone || formData.contact || formData.custom_phone || userData.phone || "",
            uid,
            eventId,
            formData,
            selectedMembershipId: selectedMembership?.id || null,
            platformGst
          });
          console.log("Dynamic Payment Verified:", paymentInfo.paymentId);
        } catch (payErr) {
          throw new Error(payErr.message || "Payment failed. Please try again.");
        }
      }

      const _sd = event.start_time ? new Date(event.start_time) : null;
      const _formattedDate = _sd
        ? _sd.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
        : event.dateLabel || 'Date TBD';
      const _formattedTime = _sd
        ? _sd.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
        : 'Time TBD';

      // Auto-discovery: verify team members
      let verifiedMembers = [];
      if (event.registrationType === 'team' && validEmails.length > 0) {
        for (const email of validEmails) {
          if (email.trim().toLowerCase() === userData.email?.toLowerCase())
            throw new Error(`You cannot add your own email (${email}) as a team member.`);

          const uSnap = await getDocs(query(collection(db, "users"), where("email", "==", email.trim().toLowerCase())));
          if (uSnap.empty)
            throw new Error(`Auto-Discovery Failed: No Hubverse account found for "${email}".`);

          const mData = uSnap.docs[0].data();
          const memberUid = uSnap.docs[0].id;

          const mAlreadyRegistered = (mData.registered_events || []).some(e => e.eventId === eventId);
          if (mAlreadyRegistered)
            throw new Error(`Team Error: "${email}" is already registered for this event!`);

          verifiedMembers.push({
            uid: memberUid,
            name: uSnap.docs[0].data().name || "Anonymous Member",
            email: uSnap.docs[0].data().email,
          });
        }
      }

      // Firestore refs (Deterministic IDs to prevent double-booking)
      const isFestEvent = Boolean(event.isFestDoc || event.isFest || event.festPricingModel || event.type === 'fest' || event.type === 'institution' || event.type === 'admin');
      const eventCollection = isFestEvent ? 'fests' : 'events';
      const eventRef = doc(db, eventCollection, eventId);
      const userRef = doc(db, 'users', uid);
      const newRegRef = doc(db, 'registrations', `${uid}_${eventId}`);
      const memberRegRefs = verifiedMembers.map(m => doc(db, 'registrations', `${m.uid}_${eventId}`));
      const teamId = event.registrationType === 'team'
        ? "TEAM-" + crypto.randomUUID().split('-')[0].toUpperCase()
        : null;

        const isApprovalRequired = Boolean(event.approvalRequired || event.approval_required || event.requiresApproval);
        const initialStatus = isApprovalRequired ? 'pending_approval' : 'approved';
        const initialApprovalStatus = isApprovalRequired ? 'pending' : 'approved';

      // Parallel encryption of all fields
      const [encryptedFormDataEntries, encFoodChoice, encVehicleEntry] = await Promise.all([
        Promise.all(
          Object.entries(formData).map(async ([k, v]) => [k, await DataCipher.encrypt(String(v))])
        ),
        formData.foodChoice ? DataCipher.encrypt(formData.foodChoice) : Promise.resolve(null),
        formData.vehicleEntry ? DataCipher.encrypt(formData.vehicleEntry) : Promise.resolve(null),
      ]);

      const regData = {
        uid,
        name: userData?.name || "Anonymous Member",
        email: userData?.email || "No Email Provided",
        institute: normalizeInstitute(userData?.institute || userData?.college || userData?.institute_name || userData?.university || userData?.university_name || "OTHER"),
        eventId,
        event_title: event.title || event.name || "Unnamed Event",
        event_location: event.venue || event.location || (event.isOnline ? "Online" : "Venue TBD"),
        venue: event.venue || event.location || (event.isOnline ? "Online" : "Venue TBD"),
        location: event.venue || event.location || (event.isOnline ? "Online" : "Venue TBD"),
        event_poster: event.posterUrl || event.imageUrl || event.banner_url || event.poster_path || event.image || event.poster || "",
        event_end_time: event.end_time || null,
        registration_data: Object.fromEntries(encryptedFormDataEntries),
        foodChoice: encFoodChoice,
        vehicleEntry: encVehicleEntry,
        status: initialStatus,
        approvalStatus: initialApprovalStatus,
        approvalRequired: isApprovalRequired,
        timestamp: serverTimestamp(),
        paymentId: paymentInfo?.paymentId || (totalPayable <= 0 ? 'FREE_EVENT' : null),
        orderId: paymentInfo?.orderId || (totalPayable <= 0 ? 'FREE_EVENT' : null),
        paid: totalPayable <= 0 ? true : !!paymentInfo,

        // Save Membership and Verification Details
        membershipType: selectedMembership?.label || 'Standard Public',
        membershipId: selectedMembership?.id || 'standard',
        verificationDetails: selectedMembership ? formData[`membership_verify_${selectedMembership.id}`] : null,

        finalPrice: totalPayable,
        platformGstRate: platformGst,
        gstAmount: totalPayable - (totalPayable / (1 + platformGst / 100)),
        basePrice: totalPayable / (1 + platformGst / 100),
        ...(teamId && { teamId, teamName, teamRole: 'leader' }),
      };

      // Atomic registration via backend Cloud Function
      const confirmRegistration = httpsCallable(functions, 'confirmRegistration');
      const confirmRes = await confirmRegistration({
        paymentId: paymentInfo?.paymentId || null,
        orderId: paymentInfo?.orderId || null,
        signature: paymentInfo?.signature || null,
        eventId,
        eventRefPath: `${eventCollection}/${eventId}`,
        regData,
        memberRegDataList: verifiedMembers.map(m => ({ ...regData, uid: m.uid, name: m.name, email: m.email, teamRole: 'member' })),
        formData,
        selectedMembershipId: selectedMembership?.id || null
      });

      const isWaitlist = confirmRes.data?.waitlisted;
      const isPendingApproval = confirmRes.data?.requiresApproval || confirmRes.data?.status === 'pending_approval' || isApprovalRequired;
      regData.status = isWaitlist ? 'waitlisted' : isPendingApproval ? 'pending_approval' : 'approved';
      regData.approvalStatus = isPendingApproval ? 'pending' : 'approved';

      // Unblock UI IMMEDIATELY
      setIsRegistered(true);
      setUserRegistration({ id: newRegRef.id, ...regData });
      setRegistering(false);

      // Clear caches
      sessionStorage.removeItem(`my_events_cache_v5_${uid}`);
      sessionStorage.removeItem(`my_events_cache_v4_${uid}`);
      sessionStorage.removeItem(`my_events_cache_v3_${uid}`);

      if (isWaitlist) {
        setStatusMessage("Added to waitlist!");
      } else if (isPendingApproval) {
        setStatusMessage("Registration request submitted for approval!");
      } else {
        setStatusMessage("Registration successful!");
      }
      setStatusType("success");

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });

      setTimeout(() => {
        setShowRegistrationToast(true);
      }, 300);

      setTimeout(() => {
        setShowFeedbackModal(true);
      }, 1500);

      // Asynchronous background persistence and notifications (Non-blocking)
      (async () => {
        try {
          const regRef = doc(db, 'registrations', regId);
          const userSubRegRef = doc(db, 'users', uid, 'registrations', regId);
          const hardeningPayload = {
            ...regData,
            regId: regId,
            registration_data: regData.registration_data,
            formData: formData,
            last_updated: serverTimestamp()
          };
          const hostUids = new Set();
          if (event.hostUid) hostUids.add(event.hostUid);
          if (event.hostId) hostUids.add(event.hostId);
          if (event.organizerId) hostUids.add(event.organizerId);
          if (event.uid) hostUids.add(event.uid);
          if (event.createdBy) hostUids.add(event.createdBy);
          if (event.creatorId) hostUids.add(event.creatorId);
          if (event.creatorUid) hostUids.add(event.creatorUid);
          if (event.user_id) hostUids.add(event.user_id);
          if (event.adminId) hostUids.add(event.adminId);
          if (event.authorId) hostUids.add(event.authorId);
          if (Array.isArray(event.admins)) {
            event.admins.forEach(id => { if (id) hostUids.add(id); });
          }
          if (Array.isArray(event.delegatedAdmins)) {
            event.delegatedAdmins.forEach(id => { if (id) hostUids.add(id); });
          }

          const requesterName = currentUser?.displayName || currentUser?.email || formData.fullName || formData.name || 'An attendee';
          const hostNotificationPromises = (isPendingApproval && hostUids.size > 0)
            ? Array.from(hostUids).map(hUid => 
                NotificationService.sendHostApprovalRequestNotification(hUid, requesterName, event.title || event.name, eventId, uid)
              )
            : [];
          
          const safeRegistrationDataPayload = {
            registration_data: regData.registration_data || formData,
            formData: formData,
            foodChoice: regData.foodChoice || null,
            vehicleEntry: regData.vehicleEntry || null,
            last_updated: serverTimestamp()
          };
          
          await Promise.allSettled([
            setDoc(regRef, safeRegistrationDataPayload, { merge: true }),
            setDoc(userSubRegRef, hardeningPayload, { merge: true }),
            paymentInfo ? NotificationService.sendPaymentNotification(uid, totalPayable, event.title || event.name) : Promise.resolve(),
            isPendingApproval 
              ? NotificationService.sendApprovalRequestSubmittedNotification(uid, event.title || event.name)
              : NotificationService.sendRegistrationNotification(uid, event.title || event.name, regData.status),
            ...hostNotificationPromises,
            ...verifiedMembers.map(m => 
              isPendingApproval 
                ? NotificationService.sendApprovalRequestSubmittedNotification(m.uid, event.title || event.name)
                : NotificationService.sendRegistrationNotification(m.uid, event.title || event.name, regData.status)
            )
          ]);
        } catch (bgErr) {
          console.warn("Background notification/sync finished with notice:", bgErr);
        }
      })();

    } catch (err) {
      console.error("Registration Error:", err);

      const hasPayment = !!paymentInfo;
      const errorMessage = hasPayment
        ? `System Error: ${err.message}. Don't worry, your payment was captured and an AUTOMATIC REFUND has been initiated. It will reflect in your account within 5-7 business days.`
        : err.message;

      setStatusMessage(errorMessage);
      setStatusType("error");
      setAlertModalMessage(errorMessage);

      if (err.isCancelled && err.orderId) {
        setRecoveryOrderId(err.orderId);
      }
    } finally {
      setRegistering(false);
    }
  };

  /* ── Early returns ── */
  if (loading) {
    return (
      <div className="event-reg-page loading-state" style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        background: '#F9F4EE',
        color: '#8B5A2B'
      }}>
        <motion.div
          animate={{ scale: [1, 1.05, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
          style={{ textAlign: 'center' }}
        >
          <div style={{ fontSize: '40px', marginBottom: '16px' }}></div>
          <p style={{
            fontSize: '12px',
            fontWeight: '900',
            letterSpacing: '3px',
            textTransform: 'uppercase',
            opacity: 0.6
          }}>Syncing Registration Deck...</p>
        </motion.div>

        {/* Subtle Skeleton Overlay */}
        <div style={{
          position: 'fixed',
          top: 0, left: 0, width: '100%', height: '100%',
          pointerEvents: 'none',
          opacity: 0.05,
          background: 'radial-gradient(circle at center, transparent 0%, #8B5A2B 100%)'
        }} />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="event-reg-page error-state" style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        background: '#F9F4EE',
        color: '#3D2D26',
        padding: '40px',
        textAlign: 'center'
      }}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ maxWidth: '450px' }}
        >
          <div style={{
            fontSize: '80px',
            marginBottom: '32px',
            filter: 'drop-shadow(0 10px 20px rgba(139, 90, 43, 0.15))',
            animation: 'float 4s ease-in-out infinite'
          }}></div>
          <h2 style={{
            fontSize: '32px',
            fontWeight: '900',
            color: '#8B5A2B',
            letterSpacing: '-1px',
            marginBottom: '20px',
            textTransform: 'uppercase'
          }}>Event Not Found</h2>
          <p style={{
            fontSize: '17px',
            lineHeight: '1.6',
            opacity: 0.8,
            color: '#3D2D26',
            marginBottom: '40px',
            fontWeight: '500'
          }}>
            {error || "The event link may have expired or was removed by the organizer. Let's get you back to the main discovery deck."}
          </p>
          <button
            onClick={() => navigate('/browse')}
            style={{
              background: '#8B5A2B',
              color: 'white',
              border: 'none',
              padding: '18px 40px',
              borderRadius: '20px',
              fontSize: '14px',
              fontWeight: '900',
              letterSpacing: '2px',
              textTransform: 'uppercase',
              cursor: 'pointer',
              boxShadow: '0 20px 40px rgba(139, 90, 43, 0.25)',
              transition: 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.transform = 'translateY(-5px) scale(1.02)';
              e.currentTarget.style.boxShadow = '0 25px 50px rgba(139, 90, 43, 0.35)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.transform = 'translateY(0) scale(1)';
              e.currentTarget.style.boxShadow = '0 20px 40px rgba(139, 90, 43, 0.25)';
            }}
          >
            Explore Events
          </button>
        </motion.div>

        <style>{`
          @keyframes float {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-20px); }
          }
        `}</style>
      </div>
    );
  }

  /* ── Derived display values (safe — after early returns) ── */
  const startDate = event.start_time ? new Date(event.start_time) : null;
  const formattedDate = startDate
    ? startDate.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
    : event.dateLabel || 'Date TBD';
  const formattedTime = startDate
    ? startDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
    : 'Time TBD';

  const title = getEventTitle(event);
  const category = getEventCategory(event);
  const venue = getEventVenue(event);
  const posterUrl = getEventImageUrl(event, baseUrl);
  const badgeLayoutId = getEventMotionId(eventId, motionSource, "badge");
  const titleLayoutId = getEventMotionId(eventId, motionSource, "title");

  const getImageUrl = (path) => {
    if (!path) return null;
    if (path.startsWith("http")) return path;
    return `${baseUrl}${path.startsWith("/") ? "" : "/"}${path}`;
  };

  const remaining = (event?.capacity || 999999) - (event?.registrationsCount || 0);
  const seatsLabel = remaining <= 0 ? 'Sold Out' : 'Available';

  const isSiblingLocked = event.is_sub_event && parentEvent?.subEventLimit === 'single' && parentEvent.subEventIds?.some(id => id !== event.id && userGlobalRegistrations.includes(id));

  // Registration is closed either because the host flipped "Reg. Open" off, or because the
  // countdown above has run out — keep both surfaces (banner + both CTA buttons) in sync.
  const isEventStarted = event?.start_time ? new Date(event.start_time).getTime() < new Date().getTime() : false;
  const isRegistrationClosed = !!event.registrationClosed || timeLeft === 'REGISTRATION CLOSED' || isEventStarted;

  // Event Services are opt-in per event — only show cards the host has actually turned on
  // (event.enabledServices: ['certificate','food','parking','kit']). Nothing configured = nothing shown.
  const enabledServiceKeys = Array.isArray(event.enabledServices)
    ? event.enabledServices
    : (event.services && typeof event.services === 'object'
      ? Object.keys(event.services).filter(k => event.services[k])
      : []);

  const displayPrice = isRegistered && userRegistration?.finalPrice !== undefined 
    ? Number(userRegistration.finalPrice) 
    : totalPayable;


  /* ═══════════════════════════════════════════════════════════ */
  if (loading) return (
    <div className="loading-container" style={{ background: '#EAD9C5' }}>
      <div className="loader">SYNCING HUBVERSE DATA...</div>
    </div>
  );

  if (error || !event) return (
    <div className="error-state-page">
      <motion.div
        className="error-content-card"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        <div className="error-icon-wrapper">
          <div className="error-pulse-ring"></div>
          <span className="error-emoji"></span>
        </div>

        <h1 className="error-headline">Event Drift Detected</h1>
        <p className="error-subtext">
          The event you're looking for seems to have drifted out of our current hub or is no longer available.
        </p>

        <div className="error-details-box">
          <code>{error || "Resource Not Found"}</code>
        </div>

        <div className="error-actions">
          <button
            className="error-action-btn"
            onClick={() => exitNavigate('/browse')}
          >
            Explore Other Events
          </button>

          <button
            className="error-secondary-btn"
            onClick={() => window.location.reload()}
          >
            Try Re-syncing
          </button>
        </div>
      </motion.div>
    </div>
  );

  const eligibility = validateAudienceEligibility(userProfile || JSON.parse(localStorage.getItem('user') || '{}'), event || {});
  const isPendingApproval = isRegistered && (
    userRegistration?.status === 'pending_approval' || 
    userRegistration?.approvalStatus === 'pending' ||
    (userRegistration?.status === 'pending' && Boolean(userRegistration?.approvalRequired || event?.approvalRequired || event?.requiresApproval || event?.approval_required))
  );
  const isRejected = isRegistered && (
    userRegistration?.status === 'rejected' || 
    userRegistration?.approvalStatus === 'rejected'
  );

  const renderTicketCard = () => (
    <div className="ticket-card">
      {/* Price header — fixed height section */}
      <div className="ticket-price-section ticket-header">
        <span className="label">TOTAL PRICE</span>
        <div key={displayPrice} className="price price-flash">
          {displayPrice === 0 ? "FREE" : currencyFormatter.format(displayPrice)}
        </div>
        <span className="tax-info" style={{ opacity: 0.5, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Inclusive of all taxes
        </span>
      </div>

      {/* Audience Restriction Warning Banner */}
      {!isRegistered && !eligibility.eligible && (
        <div style={{
          margin: '16px 28px 0',
          padding: '12px 14px',
          background: 'rgba(239, 68, 68, 0.12)',
          border: '1px solid rgba(239, 68, 68, 0.35)',
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          color: '#FCA5A5',
          fontSize: '13px',
          lineHeight: '1.4'
        }}>
          <LucideAlertCircle size={20} style={{ flexShrink: 0, color: '#EF4444' }} />
          <span>{eligibility.reason}</span>
        </div>
      )}

      {/* Price breakdown — only shown when there's something beyond the base ticket to explain */}
      {!isRegistered && selectedServices.length > 0 && (
        <div style={{ padding: '0 28px', boxSizing: 'border-box' }}>
          <div style={{
            display: 'flex', flexDirection: 'column', gap: '6px',
            padding: '12px 14px', marginTop: '4px',
            background: 'rgba(255,255,255,0.05)', borderRadius: '12px',
            border: '1px solid rgba(255,255,255,0.08)'
          }}>
            {selectedMembership ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'rgba(255,255,255,0.6)' }}>
                <span>{selectedMembership.label}</span>
                <span>{cleanPrice(selectedMembership.price) === 0 ? 'Free' : `₹${cleanPrice(selectedMembership.price)}`}</span>
              </div>
            ) : event.enableStandardTicket !== false && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'rgba(255,255,255,0.6)' }}>
                <span>{event.standardTicketLabel || 'Standard Public'}</span>
                <span>{cleanPrice(event.eventFee !== undefined ? event.eventFee : event.price) === 0 ? 'Free' : `₹${cleanPrice(event.eventFee !== undefined ? event.eventFee : event.price)}`}</span>
              </div>
            )}
            {selectedServices.map(service => (
              <div key={service} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'rgba(255,255,255,0.6)' }}>
                <span>{SERVICE_LABELS[service] || service}</span>
                <span>+₹{SERVICE_PRICES[service] || 0}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Timer row — small reserved slot, always present so card height stays consistent */}
      <div style={{ minHeight: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '8px 28px 0 28px' }}>
        {timeLeft && (
          <div style={{
            padding: '8px 16px',
            background: timeLeft.includes('CLOSED') ? 'rgba(44, 24, 16, 0.6)' : 'rgba(255,255,255,0.1)',
            borderRadius: '100px',
            fontSize: '12px',
            fontWeight: '700',
            color: timeLeft.includes('CLOSED') ? '#EAD9C5' : '#ffffff',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            letterSpacing: '1px',
            border: timeLeft.includes('CLOSED') ? '1px solid rgba(234,217,197,0.25)' : '1px solid rgba(255,255,255,0.1)',
          }}>
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
            {timeLeft}
          </div>
        )}
      </div>

      {/* Coupon row — only rendered when event has coupons; collapsed behind a toggle by default */}
      {!isRegistered && event?.coupons?.length > 0 && (
        <div style={{ padding: '12px 28px 0 28px', boxSizing: 'border-box' }}>
          {!showCouponField && !formData.couponCode ? (
            <button
              type="button"
              onClick={() => setShowCouponField(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                background: 'transparent', border: 'none', cursor: 'pointer',
                color: 'rgba(255,255,255,0.75)', fontSize: '13px', fontWeight: '700',
                letterSpacing: '0.3px', padding: '6px 0', margin: '0 auto',
                textDecoration: 'underline', textUnderlineOffset: '3px'
              }}
            >
              <Tag size={14} /> Have a coupon?
            </button>
          ) : (
            <AnimatePresence mode="wait">
              {formData.couponCode && couponSuccess && !showCouponField ? (
                <motion.div
                  key="applied"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: '10px', padding: '10px 14px'
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: '700', color: '#4ade80' }}>
                    <Tag size={14} /> {formData.couponCode} applied
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCouponField(true)}
                    style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.6)', fontSize: '12px', fontWeight: '700', cursor: 'pointer', textDecoration: 'underline' }}
                  >
                    Change
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="input"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '6px', overflow: 'hidden' }}
                >
                  <div style={{ display: 'flex', gap: '10px', width: '100%', alignItems: 'center' }}>
                    <input
                      id="coupon-input"
                      name="couponCode"
                      type="text"
                      className="coupon-input"
                      placeholder="ENTER COUPON"
                      autoFocus
                      value={couponInput}
                      onChange={e => handleCouponInputChange(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyCoupon();
                        }
                      }}
                      style={{
                        flex: 1,
                        height: '46px',
                        boxSizing: 'border-box',
                        padding: '0 16px',
                        fontSize: '14px',
                        fontWeight: '600',
                        borderRadius: '10px',
                        border: '1.5px solid rgba(44, 24, 16, 0.15)',
                        background: '#FDF9F4',
                        color: '#2C1810',
                        outline: 'none',
                        transition: 'all 0.3s ease',
                        textTransform: 'uppercase',
                        letterSpacing: '1px'
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyCoupon()}
                      style={{
                        height: '46px',
                        padding: '0 20px',
                        fontSize: '13px',
                        fontWeight: '800',
                        borderRadius: '10px',
                        border: 'none',
                        background: '#FDF9F4',
                        color: '#2C1810',
                        cursor: 'pointer',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        flexShrink: 0,
                      }}
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowCouponField(false); setCouponError(""); }}
                      aria-label="Close coupon field"
                      style={{
                        height: '46px', width: '32px', flexShrink: 0,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer'
                      }}
                    >
                      <ChevronDown size={18} style={{ transform: 'rotate(180deg)' }} />
                    </button>
                  </div>
                  {(couponError || couponSuccess) && (
                    <span style={{
                      color: couponSuccess ? '#4ade80' : '#ff8787',
                      fontSize: '11px',
                      fontWeight: '700',
                      letterSpacing: '0.3px',
                      textAlign: 'center',
                    }}>
                      {couponSuccess || couponError}
                    </span>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      )}

      {/* Details — Time + Seats */}
      <div className="ticket-details">
        <div className="ticket-info-row">
          <span className="ticket-info-label"><Clock size={18} /> Time</span>
          <span className="ticket-info-value">
            {formattedTime === 'Time TBD' ? 'Coming Soon' : (() => {
              const endTime = event.end_time ? new Date(event.end_time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }) : null;
              return endTime ? `${formattedTime}-${endTime}` : formattedTime;
            })()}
          </span>
        </div>
        <div className="ticket-info-row">
          <span className="ticket-info-label"><Users size={18} /> Seats</span>
          <span className="ticket-info-value">
            {seatsLabel === 'Sold Out' ? 'Sold Out' :
              (remaining <= 10 && remaining > 0) ? 'Only few left' : 'Available'}
          </span>
        </div>
      </div>

      {/* Approval Required Notice */}
      {!isRegistered && Boolean(event.approvalRequired || event.approval_required || event.requiresApproval) && (
        <div style={{
          margin: '0 28px 12px',
          padding: '8px 12px',
          background: 'rgba(217, 119, 6, 0.15)',
          border: '1px solid rgba(217, 119, 6, 0.35)',
          borderRadius: '10px',
          color: '#FDE68A',
          fontSize: '12px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px'
        }}>
          <span>⏳ Organizer approval required before ticket issuance</span>
        </div>
      )}

      {/* Get Ticket CTA & Schedule */}
      <div className="ticket-cta-row">
        <div className="ticket-main-cta-wrapper">
          {!recoveryOrderId && !isRegistered ? (
            <button
              className="get-ticket-btn"
              onClick={handleRegister}
              disabled={registering || isRegistrationClosed || isSiblingLocked || !eligibility.eligible || isFull}
              style={{ width: '100%', margin: 0, ...((isRegistrationClosed || isSiblingLocked || !eligibility.eligible || isFull) ? { background: '#ccc', cursor: 'not-allowed', color: '#666' } : {}) }}
            >
              <span>
                {registering ? 'Submitting...' :
                  isRegistrationClosed ? 'Registration Closed' :
                    isSiblingLocked ? 'Registration Locked' :
                      !eligibility.eligible ? 'Not Eligible' :
                        isFull ? 'Capacity Full' :
                          Boolean(event.approvalRequired || event.approval_required || event.requiresApproval) ? 'Request Approval' :
                            event.is_paid ? 'Buy Ticket' : 'Get Ticket'}
              </span>
              {!registering && <LucideTicket size={17} style={{ flexShrink: 0 }} />}
            </button>
          ) : !isRegistered ? (
            <div className="recovery-ui" style={{ margin: 0 }}>
              <p style={{ fontSize: '13px', color: 'rgba(253,249,244,0.6)', marginBottom: '12px', lineHeight: '1.4', textAlign: 'center' }}>
                Did you complete the payment via UPI? If yes, please wait a moment or click verify.
              </p>
              <button
                className="get-ticket-btn"
                style={{ background: '#3D2D26', opacity: isRecovering ? 0.7 : 1, width: '100%', margin: 0 }}
                onClick={handleVerifyPayment}
                disabled={isRecovering}
              >
                <span>{isRecovering ? 'Checking with Bank...' : 'I have already paid'}</span>
              </button>
              <button
                style={{ width: '100%', marginTop: '10px', padding: '10px', background: 'transparent', border: 'none', color: 'rgba(253,249,244,0.5)', textDecoration: 'underline', cursor: 'pointer', fontSize: '13px' }}
                onClick={() => setRecoveryOrderId(null)}
                disabled={isRecovering}
              >
                Cancel & Try Again
              </button>
            </div>
          ) : isPendingApproval ? (
            <button
              className="get-ticket-btn"
              onClick={() => exitNavigate('/my-events')}
              style={{
                width: '100%',
                margin: 0,
                background: '#EAD9C5',
                color: '#2C1810',
                border: 'none',
                cursor: 'pointer',
                fontWeight: '700'
              }}
            >
              <span>APPROVAL PENDING</span>
              <Clock size={18} style={{ flexShrink: 0, color: '#2C1810' }} />
            </button>
          ) : isRejected ? (
            <button
              className="get-ticket-btn"
              disabled
              style={{
                width: '100%',
                margin: 0,
                background: 'rgba(239, 68, 68, 0.15)',
                color: '#FCA5A5',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                cursor: 'not-allowed'
              }}
            >
              <span>REQUEST DECLINED</span>
              <LucideAlertCircle size={18} style={{ flexShrink: 0 }} />
            </button>
          ) : (
            <button
              className="get-ticket-btn success"
              onClick={() => {
                if (userRegistration) {
                  setIsQrModalOpen(true);
                } else {
                  exitNavigate('/my-events');
                }
              }}
              style={{ width: '100%', margin: 0 }}
            >
              <span>OPEN PASS</span>
              <LucideTicket size={20} />
            </button>
          )}
        </div>
        
        <button
          type="button"
          className="ticket-schedule-btn"
          onClick={() => {
            if (event?.schedulePdfUrl) {
              window.open(event.schedulePdfUrl, '_blank');
            } else {
              setIsScheduleModalOpen(true);
            }
          }}
        >
          <span>Schedule</span>
        </button>
      </div>

      {/* Community Gateway — only when registered + whatsapp group */}
      {isRegistered && event.whatsappGroup && (
        <motion.div
          className="community-gateway-card compact"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px 28px' }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#E8D5BD" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
          <div className="community-text" style={{ textAlign: 'left', flex: 1 }}>
            <h3 className="community-title" style={{ color: '#FDF9F4', margin: '0 0 4px 0' }}>Community Group</h3>
            <p style={{ fontSize: '12px', color: 'rgba(253,249,244,0.55)', margin: 0 }}>Join Event Updates</p>
          </div>
          <button className="join-comm-btn compact-btn" onClick={() => window.open(event.whatsappGroup, '_blank')}>
            <span>Join</span>
          </button>
        </motion.div>
      )}

      {/* Share / Save / Invoice */}
      <div className="ticket-actions">
        <button className="action-btn" onClick={handleShare}>
          <LucideShare2 size={16} />
          {shareFeedback || "Share"}
        </button>
        {isRegistered && (((event.is_paid || event.isPaidEvent) && ((event.price && Number(event.price) > 0) || (event.eventFee && Number(event.eventFee) > 0))) || (userRegistration?.finalPrice && Number(userRegistration.finalPrice) > 0) || (userRegistration?.paymentId && userRegistration.paymentId !== 'FREE_EVENT' && userRegistration.paymentId !== 'free')) ? (
          <button className="action-btn" onClick={handleDownloadInvoice}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Invoice
          </button>
        ) : (
          <button className="action-btn" onClick={handleSave}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
            </svg>
            {saved ? "Saved" : "Save"}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className={`event-reg-page event-page${pageExiting ? ' event-page-exit' : ''}`} style={{ '--event-theme': themeColor }}>
      <SEO
        title={event.title || event.name || "Event Registration"}
        description={`${getEventCategory(event)} event: ${event.description?.substring(0, 160) || "Register now on Hubverse."}`}
        image={getEventImageUrl(event)}
      />

      {/* Blurs the page and displays a sleek processing status modal while payment / registration is in flight */}
      <AnimatePresence>
        {registering && (
          <motion.div
            className="payment-blur-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <motion.div
              className="registration-processing-card"
              initial={{ scale: 0.9, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 10 }}
              transition={{ type: "spring", stiffness: 350, damping: 25 }}
            >
              <div className="processing-spinner-wrap">
                <Loader2 className="processing-spinner-icon" size={38} />
                <div className="processing-pulse-glow" />
              </div>
              <h3 className="processing-title">
                {event?.approvalRequired ? 'Submitting Request...' : 'Processing Registration...'}
              </h3>
              <p className="processing-desc">
                {event?.approvalRequired 
                  ? 'Connecting with host and submitting your approval details...'
                  : 'Securing your slot and preparing your digital pass...'}
              </p>
              <div className="processing-progress-track">
                <div className="processing-progress-bar" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Custom Alert Modal */}
      {alertModalMessage && createPortal(
        <div className="custom-error-modal-overlay">
          <div className="custom-error-modal">
            <div className="error-icon"></div>
            <h3>Transaction Alert</h3>
            <p>{alertModalMessage}</p>
            <button onClick={() => setAlertModalMessage("")}>Acknowledge</button>
          </div>
        </div>,
        document.body
      )}

      {/* Status Banner */}
      {statusMessage && (
        <div className={`status-bar ${statusType}`}>{statusMessage}</div>
      )}

      {/* ══ HERO ══════════════════════════════════════════════ */}
      <div className="hero-section" style={{ background: `linear-gradient(to bottom, ${themeColor}15, #EAD9C5)` }}>
        {/* The blob */}
        <div className="hero-bg-shape" />

        <span
          className="back-link"
          onClick={() => exitNavigate('/browse')}
          style={{ cursor: 'pointer' }}
        >
          <span className="back-icon">←</span> Back to events
        </span>

        <motion.div
          className="hero-container"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: 0.10, delayChildren: 0.18 } }
          }}
        >
          {/* Left: badge + title + meta */}
          <div className="hero-left">
            <motion.div
              className="event-badge"
              layoutId={badgeLayoutId}
              variants={{
                hidden: { opacity: 0, y: 20, scale: 0.95 },
                visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } }
              }}
            >
              {category || 'EVENT'}
            </motion.div>

            <motion.div
              layoutId={titleLayoutId}
              variants={{
                hidden: { opacity: 0, y: 36, skewY: 1 },
                visible: { opacity: 1, y: 0, skewY: 0, transition: { duration: 0.70, ease: [0.22, 1, 0.36, 1] } }
              }}
            >
              <h1 className="event-title">{title}</h1>
            </motion.div>

            <motion.div
              className="event-meta"
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.08 } }
              }}
            >
              <motion.div
                className="meta-card"
                variants={{ hidden: { opacity: 0, x: -12 }, visible: { opacity: 1, x: 0 } }}
              >
                <Calendar size={18} style={{ opacity: 0.85, flexShrink: 0 }} />
                <span className="meta-value">{formattedDate}</span>
              </motion.div>
              <motion.div
                className="meta-card"
                variants={{ hidden: { opacity: 0, x: -12 }, visible: { opacity: 1, x: 0 } }}
              >
                <MapPin size={18} style={{ opacity: 0.85, flexShrink: 0 }} />
                <span className="meta-value">{venue}</span>
              </motion.div>
            </motion.div>

            {/* SCROLL DOWN OPTION (User Friendly) */}
            <motion.div
              className="hero-scroll-action"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.2, duration: 0.8 }}
              style={{ display: 'flex', gap: '12px' }}
            >
              <button
                className="scroll-to-content-btn"
                onClick={() =>
                  isRegistered
                    ? (userRegistration ? setIsQrModalOpen(true) : exitNavigate('/my-events'))
                    : document.querySelector('.mobile-only-ticket-container, .sub-events-section, .content-left, .main-content-wrapper')?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                <span>
                  {isRegistered ? 'VIEW MY TICKET' : (event.enableDirectRegistration === false ? 'EXPLORE SUB-EVENTS' : 'GET TICKET')}
                </span>
                <div className="scroll-arrow-anim">
                  {isRegistered ? (
                    <LucideTicket size={18} />
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <path d="M7 13l5 5 5-5M7 6l5 5 5-5" />
                    </svg>
                  )}
                </div>
              </button>
              
              <button
                className="scroll-to-content-btn"
                onClick={() => {
                  if (event?.schedulePdfUrl) {
                    window.open(event.schedulePdfUrl, '_blank');
                  } else {
                    setIsScheduleModalOpen(true);
                  }
                }}
              >
                <span>SCHEDULE</span>
                <Calendar size={18} />
              </button>
            </motion.div>
          </div>

          {/* Right: interactive poster — Figma 345-606 */}
          <motion.div
            className="hero-right"
            variants={{
              hidden: { opacity: 0, x: 60, rotateZ: 10 },
              visible: { opacity: 1, x: 0, rotateZ: 0, transition: { duration: 0.80, ease: [0.22, 1, 0.36, 1] } }
            }}
          >
            <div
              className={`poster-container${posterUrl ? ' has-image' : ''}`}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * 100;
                const y = ((e.clientY - rect.top) / rect.height) * 100;
                const rx = ((y / 100) - 0.5) * 6;
                const ry = ((x / 100) - 0.5) * -6;
                e.currentTarget.style.transform =
                  `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) scale(1.04) rotateZ(6deg)`;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = '';
              }}
            >
              {/* Background image (blended behind content) */}
              {posterUrl && (
                <img
                  src={posterUrl}
                  alt={title}
                  className="hero-poster-img"
                  onError={(e) => {
                    e.target.style.display = 'none'; // Hide broken image
                    e.target.parentElement.classList.add('no-poster');
                  }}
                />
              )}

              {/* Main content - only render overlays if there is no poster image */}
              {!posterUrl && (
                <>
                  <div className="poster-main" style={{ '--poster-fallback-bg': `url(${defaultPosterBg})` }}>
                    <h2 className="poster-event-title">{title}</h2>
                    <div className="poster-body">
                      <div className="poster-info-icon">i</div>
                      <p className="poster-description">
                        {event.description
                          ? event.description.slice(0, 160)
                          : "Join us for an exciting event filled with innovation, learning, and networking opportunities."}
                      </p>
                    </div>
                  </div>

                  {/* Sidebar address strip */}
                  <div className="poster-sidebar">
                    <span className="poster-address">{venue || '123 ANYWHERE ST., ANY CITY'}</span>
                    <div className="poster-sidebar-deco" />
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      </div>

      <div className="content-divider" />

      {/* SUB-EVENTS SECTION */}
      {subEvents.length > 0 && (
        <motion.div 
          className="sub-events-section"
          style={{ padding: '0 24px 48px 24px', maxWidth: '1200px', margin: '0 auto', width: '100%' }}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px', justifyContent: 'center' }}>
            <h2 style={{ fontSize: '32px', fontWeight: '800', margin: 0, color: 'var(--text-dark)' }}>Explore Sub-Events</h2>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '24px' }}>
            {subEvents.map(sub => {
              const isRegisteredForThis = userGlobalRegistrations.includes(sub.id);
              const isRegisteredForAny = subEvents.some(s => userGlobalRegistrations.includes(s.id));
              const singleModeLocked = event.subEventLimit === 'single' && isRegisteredForAny && !isRegisteredForThis;

              return (
              <div key={sub.id} style={{ 
                background: '#fff', borderRadius: '24px', overflow: 'hidden',
                boxShadow: '0 4px 20px rgba(0,0,0,0.05)', border: '1px solid rgba(0,0,0,0.05)',
                display: 'flex', flexDirection: 'column', transition: 'transform 0.2s, box-shadow 0.2s',
                cursor: singleModeLocked ? 'not-allowed' : 'pointer',
                opacity: singleModeLocked ? 0.6 : 1
              }} 
              className="sub-event-card"
              onClick={() => {
                if (!singleModeLocked) window.open(`/event/register?event=${sub.id}`, '_blank');
              }}
              onMouseOver={(e) => {
                if (!singleModeLocked) {
                  e.currentTarget.style.transform = 'translateY(-4px)';
                  e.currentTarget.style.boxShadow = '0 12px 30px rgba(0,0,0,0.08)';
                }
              }}
              onMouseOut={(e) => {
                if (!singleModeLocked) {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.05)';
                }
              }}
              >
                {/* Poster Image */}
                <div style={{
                  width: '100%', height: '180px', 
                  background: sub.posterUrl ? `url(${sub.posterUrl}) center/cover no-repeat` : 'var(--event-theme)',
                  position: 'relative'
                }}>
                   {/* Logo overlay if exists */}
                   {sub.logoUrl && (
                      <div style={{
                          position: 'absolute', bottom: '-20px', left: '20px',
                          width: '56px', height: '56px', borderRadius: '16px',
                          background: `url(${sub.logoUrl}) center/contain no-repeat white`,
                          boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                      }} />
                   )}
                </div>

                <div style={{ padding: sub.logoUrl ? '32px 24px 24px 24px' : '24px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                    <h3 style={{ fontSize: '20px', fontWeight: '800', margin: '0 0 8px 0', color: '#1a1a1a', lineHeight: '1.3' }}>{sub.title}</h3>
                    <p style={{ fontSize: '14px', color: 'rgba(0,0,0,0.5)', margin: '0 0 20px 0', flex: 1 }}>
                      {sub.registrationType === 'team' ? ` Team Event (${sub.teamSizeMax} Max)` : ' Individual Event'}
                    </p>
                    <button 
                      style={{
                        width: '100%', padding: '14px', borderRadius: '12px', border: 'none',
                        background: singleModeLocked ? '#e0e0e0' : (isRegisteredForThis ? '#4A2C1A' : 'rgba(139, 90, 43, 0.1)'), 
                        color: singleModeLocked ? '#999' : (isRegisteredForThis ? '#EAD9C5' : 'var(--event-theme)'), 
                        fontWeight: '700',
                        fontSize: '14px', transition: 'background 0.2s',
                        cursor: singleModeLocked ? 'not-allowed' : 'pointer'
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!singleModeLocked) window.open(`/event/register?event=${sub.id}`, '_blank');
                      }}
                      disabled={singleModeLocked}
                    >
                      {isRegisteredForThis ? 'Registered ✓' : (singleModeLocked ? 'Registration Locked' : 'Register Now')}
                    </button>
                </div>
              </div>
            )})}
          </div>
        </motion.div>
      )}

      {/* ══ MAIN CONTENT ══════════════════════════════════════ */}
      <div className="main-content-wrapper">

        {/* ── LEFT COLUMN ── */}
        <div className="content-left">

          {/* ─ Mobile Ticket Card (Visible only on mobile) ─ */}
          <div className="mobile-only-ticket-container">
            {event.enableDirectRegistration !== false || isRegistered ? (
              renderTicketCard()
            ) : (
              <div className="fest-hub-side-card" style={{
                background: '#3D2D26',
                borderRadius: '24px',
                padding: '24px',
                color: '#FDF9F4',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                boxShadow: '0 12px 32px rgba(44, 24, 16, 0.15)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                marginBottom: '24px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(232, 213, 189, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#E8D5BD' }}>
                    <LucideTicket size={20} />
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.6, fontWeight: '700' }}>FEST HUB</span>
                    <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#FDF9F4' }}>Multi-Event Festival</h4>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: '13px', lineHeight: '1.5', color: 'rgba(253, 249, 244, 0.75)' }}>
                  Direct ticket purchasing for this fest container is disabled. Explore and register for individual sub-events below.
                </p>
                {subEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => document.querySelector('.sub-events-section')?.scrollIntoView({ behavior: 'smooth' })}
                    style={{
                      background: '#E8D5BD',
                      color: '#2C1810',
                      border: 'none',
                      borderRadius: '12px',
                      padding: '12px 18px',
                      fontWeight: '800',
                      fontSize: '13px',
                      cursor: 'pointer',
                      letterSpacing: '0.5px',
                      textTransform: 'uppercase'
                    }}
                  >
                    View {subEvents.length} Sub-Event{subEvents.length > 1 ? 's' : ''}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ─ Already registered ─ */}
              {event.enableDirectRegistration !== false && !isRegistered && (
                <>
                {isRegistrationClosed ? (
                  <div style={{
                    background: '#FBF4EA', padding: '20px 26px', borderRadius: '16px',
                    border: '1.5px solid rgba(139,90,43,0.3)', color: '#3D2C24', fontWeight: '700',
                    display: 'flex', alignItems: 'center', gap: '12px', maxWidth: '440px',
                    boxShadow: '0 10px 30px rgba(44,24,16,0.12)', marginBottom: '32px'
                  }}>
                    <Lock size={22} style={{ flexShrink: 0, color: '#8B5A2B' }} />
                    <span>
                      {event.registrationClosed
                        ? 'Registration is currently closed by the host. No inputs are being accepted.'
                        : 'Registration for this event has ended.'}
                    </span>
                  </div>
                ) : (
                <motion.section 
              className="section registration-form-section active-step" 
              data-step="1" 
              style={{ position: 'relative' }}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              {requiresFestTicket && !isRegistered && (
                <div style={{
                  position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                  background: 'rgba(255, 255, 255, 0.7)',
                  backdropFilter: 'blur(5px)', zIndex: 11,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '24px',
                  padding: '20px'
                }}>
                  <div style={{
                    background: '#FBF4EA', padding: '32px', borderRadius: '20px',
                    border: '1.5px solid rgba(139,90,43,0.3)', color: '#3D2C24',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '16px', maxWidth: '440px',
                    boxShadow: '0 20px 45px rgba(44,24,16,0.25)'
                  }}>
                    <LucideTicket size={36} style={{ color: '#8B5A2B' }} />
                    <h3 style={{ margin: 0, fontSize: '20px', fontWeight: '800' }}>Fest Ticket Required</h3>
                    <p style={{ margin: 0, fontSize: '15px', lineHeight: '1.5', opacity: 0.85 }}>
                      You need a valid ticket for <strong>{parentEvent?.title || 'the Parent Fest'}</strong> to register for this event.
                    </p>
                    <button
                      onClick={() => navigate(`/event/register?event=${parentEvent?.id}`)}
                      style={{
                        background: '#8B5A2B', color: '#fff', border: 'none',
                        padding: '12px 24px', borderRadius: '12px', fontSize: '15px', fontWeight: '700',
                        marginTop: '8px', cursor: 'pointer', transition: 'background 0.2s', width: '100%'
                      }}
                      onMouseOver={(e) => e.target.style.background = '#6F4822'}
                      onMouseOut={(e) => e.target.style.background = '#8B5A2B'}
                    >
                      Buy Fest Ticket
                    </button>
                  </div>
                </div>
              )}

              {/* ─ Smart Membership & Registration Details ─ */}
              {/* 1. Membership / Pricing */}
                {event.isPaidEvent && event.membershipPricing?.length > 0 && (
                  <div className="membership-block">
                    <h2 className="section-title">Pricing Category</h2>
                    <p className="form-hint">Select your status to apply the correct pricing.</p>
                    <div className="membership-options-grid">
                      {/* Standard Option (ONLY show if enabled) */}
                      {event.enableStandardTicket !== false && (
                        <div
                          className={`membership-card ${!selectedMembership ? 'active' : ''}`}
                          onClick={() => setSelectedMembership(null)}
                        >
                          <span className="membership-label" style={{ fontSize: '12px', opacity: 0.6, marginBottom: '4px' }}>STANDARD PUBLIC</span>
                          <span className="membership-name" style={{ fontSize: '18px', fontWeight: '800' }}>{event.standardTicketLabel || 'Standard Public'}</span>
                          <span className="membership-price" style={{ fontSize: '24px', fontWeight: '800' }}>
                            {parseFloat(event.eventFee !== undefined ? event.eventFee : event.price) === 0 ? 'FREE' : `₹${event.eventFee !== undefined ? event.eventFee : event.price}`}
                          </span>
                          <div className={`radio-indicator ${!selectedMembership ? 'checked' : ''}`}>
                            {!selectedMembership && '✓'}
                          </div>
                        </div>
                      )}

                      {event.membershipPricing.map((m) => {
                        const isActive = selectedMembership?.id === m.id;
                        return (
                          <div
                            key={m.id}
                            className={`membership-card ${isActive ? 'active' : ''}`}
                            onClick={() => setSelectedMembership(m)}
                          >
                            <span className="membership-label" style={{ fontSize: '12px', opacity: 0.6, marginBottom: '4px' }}>{m.label}</span>
                            <span className="membership-name" style={{ fontSize: '18px', fontWeight: '800' }}>{m.name || m.label}</span>
                            <span className="membership-price" style={{ fontSize: '24px', fontWeight: '800' }}>
                              {parseFloat(m.price) === 0 ? 'FREE' : `₹${m.price}`}
                            </span>
                            <div className={`radio-indicator ${isActive ? 'checked' : ''}`}>
                              {isActive && '✓'}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Conditional Verification Question */}
                    {selectedMembership?.verificationQuestion && (
                      <div className="form-group conditional-question">
                        <label className="form-label">
                          {selectedMembership.verificationQuestion} <span className="required">*</span>
                        </label>
                        <input
                          id={`membership_verify_${selectedMembership.id}`}
                          name={`membership_verify_${selectedMembership.id}`}
                          type="text"
                          className={`form-input ${validationErrors?.[`membership_verify_${selectedMembership.id}`] ? 'error' : ''}`}
                          placeholder="Enter details here..."
                          required
                          value={formData[`membership_verify_${selectedMembership.id}`] || ''}
                          onChange={(e) => handleInputChange(`membership_verify_${selectedMembership.id}`, e.target.value)}
                        />
                        {validationErrors?.[`membership_verify_${selectedMembership.id}`] && (
                          <span className="field-error">{validationErrors[`membership_verify_${selectedMembership.id}`]}</span>
                        )}
                        <p className="form-hint">This information is required for the {selectedMembership.label} price.</p>
                      </div>
                    )}
                  </div>
                )}

              {/* ─ Special Note (Placed right after Pricing Category in web view, before Additional Questions in mobile view) ─ */}
              {Boolean((event.specialNote || event.special_note)?.trim()) && (
                <div className="special-note-block form-section-divider">
                  <h2 className="section-title">Special Note</h2>
                  <div className="special-note-card">
                    <div className="special-note-badge">
                      <LucideAlertCircle size={14} />
                      <span>Important</span>
                    </div>
                    <p className="special-note-text">
                      {event.specialNote || event.special_note}
                    </p>
                  </div>
                </div>
              )}

              {/* ─ Team form ─ */}
              {event.registrationType === 'team' && (
                <div className="form-section-divider" style={{ marginBottom: '40px' }}>
                  <h2 className="section-title">Team Information</h2>
                  <p className="form-hint">
                    Your team must have between {currentTeamSizeMin} and {currentTeamSizeMax} members.
                    <b> Note:</b> All members must have a Hubverse account. Enter their registered emails below to add them to your team.
                  </p>
                  {validationErrors?.teamSize && <span className="field-error" style={{ marginBottom: '16px', marginTop: '-6px' }}>{validationErrors.teamSize}</span>}
                  {validationErrors?.teamEmails && <span className="field-error" style={{ marginBottom: '16px', marginTop: '-6px' }}>{validationErrors.teamEmails}</span>}

                  {/* Step 1 — pick how many teammates before asking for anyone's email */}
                  {currentTeamSizeMax > currentTeamSizeMin && (
                    <div className="team-size-picker">
                      <label className="form-label" style={{ marginBottom: '12px', display: 'block' }}>
                        Number of Teammates <span className="required">*</span>
                      </label>
                      <div className="team-size-options">
                        {Array.from({ length: currentTeamSizeMax - currentTeamSizeMin + 1 }).map((_, idx) => {
                          const size = currentTeamSizeMin + idx;
                          return (
                            <button
                              type="button"
                              key={size}
                              className={`team-size-btn ${teamSize === size ? 'active' : ''}`}
                              onClick={() => setTeamSize(size)}
                            >
                              {size}
                            </button>
                          );
                        })}
                      </div>
                      <p className="form-hint" style={{ marginTop: '10px', marginBottom: 0 }}>
                        {teamSize
                          ? `Your team will have ${teamSize} member${teamSize > 1 ? 's' : ''}, including you.`
                          : 'Choose how many members are on your team to continue.'}
                      </p>
                    </div>
                  )}

                  {(teamSize !== null) && (
                  <div className="form-grid" style={{ marginTop: currentTeamSizeMax > currentTeamSizeMin ? '28px' : '0' }}>
                    <div className="form-group" style={{ gridColumn: 'span 2' }}>
                      <label className="form-label" htmlFor="teamName">Team Name <span className="required">*</span></label>
                      <input id="teamName" name="teamName" type="text" className={`form-input ${validationErrors?.teamName ? 'error' : ''}`} placeholder="e.g. The Innovators"
                        value={teamName} onChange={e => setTeamName(e.target.value)} />
                      {validationErrors?.teamName && <span className="field-error">{validationErrors.teamName}</span>}
                    </div>
                    {Array.from({ length: Math.max((teamSize || currentTeamSizeMin) - 1, 0) }).map((_, i) => (
                      <div className="form-group" key={`m-${i}`}>
                        <label className="form-label" htmlFor={`teamEmail_${i}`}>
                          Member {i + 2} Email
                          <span className="required"> *</span>
                        </label>
                        <div className="verify-member-container" style={{ display: 'flex', gap: '10px', width: '100%', alignItems: 'center' }}>
                          <input
                            id={`teamEmail_${i}`}
                            name={`teamEmail_${i}`}
                            type="email"
                            className="form-input"
                            placeholder="member@college.edu"
                            value={teamEmails[i] || ''}
                            onChange={e => handleEmailChange(i, e.target.value)}
                            style={{ flex: 1 }}
                          />
                          <button
                            type="button"
                            className="verify-member-btn"
                            onClick={() => handleVerifyMember(i)}
                            style={{
                              height: '52px',
                              boxSizing: 'border-box',
                              padding: '0 20px',
                              fontSize: '13px',
                              fontWeight: '800',
                              borderRadius: '14px',
                              border: 'none',
                              background: '#8B5A2B',
                              color: '#fff',
                              cursor: 'pointer',
                              transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                              boxShadow: '0 4px 12px rgba(139,90,43,0.2)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              textTransform: 'uppercase',
                              letterSpacing: '0.5px',
                              whiteSpace: 'nowrap'
                            }}
                            onMouseEnter={e => {
                              e.target.style.background = '#3D2D26';
                              e.target.style.transform = 'translateY(-1px)';
                              e.target.style.boxShadow = '0 6px 16px rgba(61,45,38,0.3)';
                            }}
                            onMouseLeave={e => {
                              e.target.style.background = '#8B5A2B';
                              e.target.style.transform = 'translateY(0)';
                              e.target.style.boxShadow = '0 4px 12px rgba(139,90,43,0.2)';
                            }}
                          >
                            Verify
                          </button>
                        </div>

                        <AnimatePresence mode="wait">
                          {discoveryResults[i] && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.95, y: 10 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.95, y: 10 }}
                              className="discovery-card"
                              style={{
                                marginTop: '12px',
                                background: 'white',
                                borderRadius: '16px',
                                padding: '12px',
                                border: `1px solid ${discoveryResults[i].error ? '#ffcdd2' : (discoveryResults[i].selected ? '#8B5A2B' : '#e0e0e0')}`,
                                boxShadow: '0 10px 25px rgba(0,0,0,0.08)',
                                position: 'relative',
                                overflow: 'hidden'
                              }}
                            >
                              {discoveryResults[i].loading ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px' }}>
                                  <div className="shimmer-circle" style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#f0f0f0' }}></div>
                                  <div style={{ flex: 1 }}>
                                    <div className="shimmer-line" style={{ width: '60%', height: '10px', background: '#f0f0f0', marginBottom: '4px' }}></div>
                                    <div className="shimmer-line" style={{ width: '40%', height: '8px', background: '#f0f0f0' }}></div>
                                  </div>
                                </div>
                              ) : discoveryResults[i].error ? (
                                <div style={{ color: '#c62828', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', padding: '4px' }}>
                                  <span></span> {discoveryResults[i].error}
                                </div>
                              ) : discoveryResults[i].user && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                  <div className="user-avatar" style={{
                                    width: '44px', height: '44px',
                                    borderRadius: '50%',
                                    background: '#8B5A2B',
                                    color: 'white',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontWeight: '800', fontSize: '16px'
                                  }}>
                                    {discoveryResults[i].user.name?.[0] || 'U'}
                                  </div>
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontWeight: '700', fontSize: '14px', color: '#1a1a1a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                      {discoveryResults[i].user.name}
                                    </div>
                                    <div style={{ fontSize: '11px', color: '#666', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                      {discoveryResults[i].user.email}
                                    </div>
                                  </div>
                                  {!discoveryResults[i].selected && (
                                    <button
                                      onClick={() => selectSuggestedUser(i, discoveryResults[i].user)}
                                      style={{
                                        background: '#8B5A2B',
                                        color: 'white',
                                        border: 'none',
                                        padding: '6px 12px',
                                        borderRadius: '8px',
                                        fontSize: '11px',
                                        fontWeight: '700',
                                        cursor: 'pointer'
                                      }}
                                    >Select</button>
                                  )}
                                  {discoveryResults[i].selected && (
                                    <span style={{ color: '#2e7d32', fontSize: '18px' }}>✓</span>
                                  )}
                                </div>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ))}
                  </div>
                  )}
                </div>
              )}
                {/* 2. Primary Registration Fields */}
                {event.registration_fields?.length > 0 && (
                  <div className="fields-block form-section-divider" style={{ marginBottom: event.customQuestions?.length > 0 ? '40px' : '0' }}>
                    <h2 className="section-title">Registration Details</h2>
                    <p className="form-hint">Provide your primary details for the event registry.</p>
                    <div className="form-grid">
                      {event.registration_fields.map(field => (
                        <div className="form-group" key={field.id}>
                          <label className="form-label">
                            {field.label} {field.required && <span className="required">*</span>}
                          </label>
                          {field.id?.toLowerCase() === 'year' || field.label?.toLowerCase() === 'year' ? (
                            <select className={`form-input ${validationErrors?.[field.id] ? 'error' : ''}`}
                              value={formData[field.id] || ''}
                              onChange={e => handleInputChange(field.id, e.target.value)}
                              required={field.required}>
                              <option value="">Select Year</option>
                              <option value="1st Year">1st Year</option>
                              <option value="2nd Year">2nd Year</option>
                              <option value="3rd Year">3rd Year</option>
                              <option value="4th Year">4th Year</option>
                              <option value="Passed Out / Graduated">Passed Out / Graduated</option>
                              <option value="Other">Other</option>
                            </select>
                          ) : field.type === 'select' ? (
                            <select id={field.id} name={field.id} className={`form-input ${validationErrors?.[field.id] ? 'error' : ''}`}
                              value={formData[field.id] || ''}
                              onChange={e => handleInputChange(field.id, e.target.value)}
                              required={field.required}>
                              <option value="">Select {field.label}</option>
                              {field.options.map(o => <option key={o} value={o}>{o}</option>)}
                            </select>
                          ) : (
                            <input id={field.id} name={field.id} type={field.type || 'text'} className={`form-input ${validationErrors?.[field.id] ? 'error' : ''}`}
                              placeholder={`Enter ${field.label}`}
                              required={field.required}
                              value={formData[field.id] || ''}
                              onChange={e => handleInputChange(field.id, e.target.value)} />
                          )}
                          {validationErrors?.[field.id] && <span className="field-error">{validationErrors[field.id]}</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Custom Questions */}
                {event.customQuestions?.length > 0 && (
                  <div className="questions-block form-section-divider">
                    <h2 className="section-title">Additional Questions</h2>
                    <p className="form-hint">The host has requested some additional information.</p>
                    <div className="form-grid">
                      {event.customQuestions
                        .filter(q => {
                          // 1. Membership Level Logic
                          if (q.visibleFor && q.visibleFor !== 'all') {
                            const allowed = Array.isArray(q.visibleFor) ? q.visibleFor : [q.visibleFor];
                            const currentId = selectedMembership ? selectedMembership.id : 'standard';
                            if (!allowed.includes(currentId)) return false;
                          }

                          // 2. Conditional "Smart" Logic
                          if (q.dependsOn) {
                            const parentAnswer = formData[`custom_${q.dependsOn}`] || formData[q.dependsOn];
                            if (parentAnswer !== q.triggerValue) return false;
                          }

                          return true;
                        })
                        .map(q => (
                          <div 
                            className={`form-group conditional-question ${openSelectId === q.id ? 'has-open-dropdown' : ''}`} 
                            key={q.id}
                            style={{ zIndex: openSelectId === q.id ? 95 : 1 }}
                          >
                            <label className="form-label">
                              {q.text} {q.required && <span className="required">*</span>}
                            </label>
                            {q.type === 'multi-select' ? (
                            <>
                              <div className="checkbox-group" style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}>
                                {(q.options || '').split(',').map(o => {
                                  const label = o.trim();
                                  const pricing = q.optionsWithPricing?.find(p => p.label?.trim().toLowerCase() === label.toLowerCase());
                                  const isChecked = (formData[`custom_${q.id}`] || []).includes(label);

                                  return (
                                    <label key={label} className={`checkbox-item-wrapper ${isChecked ? 'checked' : ''}`} style={{
                                      display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px',
                                      background: isChecked ? 'var(--event-theme)10' : 'rgba(0,0,0,0.03)',
                                      borderRadius: '12px', cursor: 'pointer', border: '1px solid',
                                      borderColor: isChecked ? 'var(--event-theme)' : 'transparent',
                                      transition: 'all 0.2s ease'
                                    }}>
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={(e) => {
                                          const current = formData[`custom_${q.id}`] || [];
                                          const next = e.target.checked
                                            ? [...current, label]
                                            : current.filter(item => item !== label);
                                          handleInputChange(`custom_${q.id}`, next);
                                        }}
                                        style={{ width: '18px', height: '18px', accentColor: 'var(--event-theme)' }}
                                      />
                                      <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '14px', fontWeight: '500' }}>{label}</span>
                                        {pricing?.price > 0 && <span style={{ fontSize: '13px', opacity: 0.6 }}>+ ₹{pricing.price}</span>}
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                              {validationErrors?.[`custom_${q.id}`] && <span className="field-error">{validationErrors[`custom_${q.id}`]}</span>}
                            </>
                            ) : q.type === 'dropdown' || q.type === 'boolean' || q.type === 'file' ? (
                              q.type === 'file' ? (
                                <div className="file-upload-wrapper">
                                  <div
                                    className={`form-input file-input-trigger ${uploadingFiles[q.id] ? 'uploading' : ''} ${validationErrors?.[`custom_${q.id}`] ? 'error' : ''}`}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      cursor: 'pointer',
                                      userSelect: 'none',
                                      gap: '12px',
                                      height: '56px',
                                      boxSizing: 'border-box'
                                    }}
                                    onClick={() => document.getElementById(`file_input_${q.id}`).click()}
                                  >
                                    {uploadingFiles[q.id] ? (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#8B5A2B', fontSize: '15px', fontWeight: '500' }}>
                                        <Loader2 size={18} style={{ animation: 'spinMini 0.8s linear infinite' }} />
                                        <span>Uploading file...</span>
                                      </div>
                                    ) : formData[`custom_${q.id}`] ? (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                                        <Check size={18} color="#166534" strokeWidth={2.5} />
                                        <span style={{ fontSize: '15px', fontWeight: '600', color: '#166534', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                                          File Attached
                                        </span>
                                      </div>
                                    ) : (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'rgba(139, 90, 43, 0.55)', fontSize: '15px' }}>
                                        <Upload size={17} color="rgba(139, 90, 43, 0.55)" strokeWidth={2} />
                                        <span>Upload JPG/PNG (Max 2MB)</span>
                                      </div>
                                    )}

                                    <span style={{
                                      fontSize: '12px',
                                      fontWeight: '700',
                                      color: formData[`custom_${q.id}`] ? '#166534' : '#8B5A2B',
                                      background: formData[`custom_${q.id}`] ? 'rgba(22, 101, 52, 0.1)' : 'rgba(139, 90, 43, 0.1)',
                                      padding: '5px 12px',
                                      borderRadius: '8px',
                                      flexShrink: 0
                                    }}>
                                      {formData[`custom_${q.id}`] ? 'Change' : 'Browse'}
                                    </span>
                                  </div>
                                  <input
                                    id={`file_input_${q.id}`}
                                    name={`file_input_${q.id}`}
                                    type="file"
                                    accept="image/jpeg,image/png"
                                    style={{ display: 'none' }}
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;

                                      // Strict 2MB Limit
                                      if (file.size > 2 * 1024 * 1024) {
                                        alert("File is too large! Maximum size allowed is 2MB.");
                                        return;
                                      }

                                      setUploadingFiles(prev => ({ ...prev, [q.id]: true }));
                                      try {
                                        const url = await UploadService.uploadImage(file, 'custom_registrations');
                                        handleInputChange(`custom_${q.id}`, url);
                                      } catch (err) {
                                        alert("Upload failed. Please try again.");
                                      } finally {
                                        setUploadingFiles(prev => ({ ...prev, [q.id]: false }));
                                      }
                                    }}
                                  />
                                  {validationErrors?.[`custom_${q.id}`] && <span className="field-error">{validationErrors[`custom_${q.id}`]}</span>}
                                </div>
                              ) : (
                                <>
                                  <SmoothSelect
                                    className={`reg-select ${validationErrors?.[`custom_${q.id}`] ? 'error' : ''}`}
                                    value={formData[`custom_${q.id}`] || ''}
                                    placeholder={q.type === 'boolean' ? 'Select Yes/No' : 'Select Option'}
                                    options={
                                      q.type === 'boolean'
                                        ? [
                                            { value: 'Yes', label: 'Yes' },
                                            { value: 'No', label: 'No' },
                                          ]
                                        : (q.options || '')
                                            .split(',')
                                            .map(o => o.trim())
                                            .filter(Boolean)
                                            .map(o => ({ value: o, label: o }))
                                    }
                                    onChange={(val) => handleInputChange(`custom_${q.id}`, val)}
                                    onOpenChange={(isOpen) => setOpenSelectId(isOpen ? q.id : null)}
                                  />
                                  {validationErrors?.[`custom_${q.id}`] && <span className="field-error">{validationErrors[`custom_${q.id}`]}</span>}
                                  {(formData[`custom_${q.id}`] === 'Other' || formData[`custom_${q.id}`] === 'Others') && (
                                    <>
                                      <input
                                        type="text"
                                        className={`form-input ${validationErrors?.[`custom_${q.id}_other`] ? 'error' : ''}`}
                                        id={`custom_${q.id}_other`} name={`custom_${q.id}_other`} placeholder="Please specify"
                                        style={{ marginTop: '10px' }}
                                        value={formData[`custom_${q.id}_other`] || ''}
                                        onChange={e => handleInputChange(`custom_${q.id}_other`, e.target.value)}
                                      />
                                      {validationErrors?.[`custom_${q.id}_other`] && <span className="field-error">{validationErrors[`custom_${q.id}_other`]}</span>}
                                    </>
                                  )}
                                </>
                                )
                              ) : (
                                <input type="text" className={`form-input ${validationErrors?.[`custom_${q.id}`] ? 'error' : ''}`} id={`custom_${q.id}`} name={`custom_${q.id}`} placeholder="Your answer"
                                  value={formData[`custom_${q.id}`] || ''}
                                  onChange={e => handleInputChange(`custom_${q.id}`, e.target.value)} />
                              )}
                              {q.type !== 'multi-select' && q.type !== 'file' && q.type !== 'dropdown' && q.type !== 'boolean' && validationErrors?.[`custom_${q.id}`] && <span className="field-error">{validationErrors[`custom_${q.id}`]}</span>}
                    </div>
                        ))}
                  </div>
                  </div>
                )}
            </motion.section>
            )}

          {/* ─ Service add-ons — only rendered when open & the host has enabled at least one ─ */}
          {!isRegistrationClosed && enabledServiceKeys.length > 0 && (
          <motion.section
            className="section service-addons-section"
            data-step="4"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="section-title">Event Services</h2>
            <p className="form-hint">
              The host is providing additional services for this event.
            </p>

            <div className="event-services-grid">
              {[
                { key: 'certificate', icon: certificateIcon, label: 'Certificate' },
                { key: 'food', icon: foodCouponIcon, label: 'Food Coupon' },
                { key: 'parking', icon: parkingPassIcon, label: 'Parking Pass' },
                { key: 'kit', icon: eventKitIcon, label: 'Event Kit' },
              ].filter(s => enabledServiceKeys.includes(s.key)).map(s => (
                <div
                  key={s.key}
                  className={`service-card ${selectedServices.includes(s.key) ? "selected" : ""}`}
                  onClick={() => toggleService(s.key)}
                >
                  <div className="service-left">
                    <img src={s.icon} alt={s.label} className="service-icon" />
                    <div className="service-text">
                      <h4>{s.label}</h4>
                      <span>₹{SERVICE_PRICES[s.key]}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.section>
          )}
          </>
        )}

        {/* ─ Registration Status (Pending Approval, Rejected, or Confirmed) ─ */}
        {isPendingApproval ? (
          <motion.div
            className="registration-status-premium"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="registration-glow" />
            <div className="registration-icon">
              {/* Pulsing ring indicator */}
              {[0, 1].map(i => (
                <motion.span
                  key={i}
                  className="registration-burst-ring"
                  initial={{ opacity: 0.6, scale: 0.8 }}
                  animate={{ opacity: 0, scale: 1.8 }}
                  transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.9, ease: 'easeOut' }}
                />
              ))}
              <Clock size={24} color="#FDF9F4" />
            </div>
            <div className="registration-content">
              <span className="registration-label">
                REQUEST SUBMITTED · PENDING APPROVAL
              </span>
              <h3>Awaiting Host Approval</h3>
              <p>Your request has been submitted to the organizer. You will receive an alert and ticket once approved.</p>
            </div>
          </motion.div>
        ) : isRejected ? (
          <motion.div
            className="registration-status-premium"
            style={{ borderColor: 'rgba(220, 38, 38, 0.25)' }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="registration-glow" style={{ background: 'radial-gradient(circle, rgba(239,68,68,0.12), transparent)' }} />
            <div className="registration-icon" style={{ background: '#7F1D1D' }}>
              <LucideAlertCircle size={24} color="#FCA5A5" />
            </div>
            <div className="registration-content">
              <span className="registration-label" style={{ color: '#DC2626' }}>
                REQUEST DECLINED
              </span>
              <h3>Registration Not Approved</h3>
              <p>Your registration request was not accepted by the event organizer.</p>
            </div>
          </motion.div>
        ) : isRegistered && (
          <motion.div
            className="registration-status-premium"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="registration-glow" />
            <div className="registration-icon">
              {/* Celebratory burst rings — play once, then fade out */}
              {[0, 1, 2].map(i => (
                <motion.span
                  key={i}
                  className="registration-burst-ring"
                  initial={{ opacity: 0.5, scale: 0.6 }}
                  animate={{ opacity: 0, scale: 2.2 }}
                  transition={{ duration: 1, delay: 0.15 + i * 0.12, ease: 'easeOut' }}
                />
              ))}
              <motion.svg
                width="24" height="24" viewBox="0 0 24 24" fill="none"
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 380, damping: 18, delay: 0.1 }}
              >
                <motion.path
                  d="M4 12.5L9.5 18L20 6"
                  stroke="white"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, delay: 0.25, ease: 'easeOut' }}
                />
              </motion.svg>
            </div>
            <div className="registration-content">
              <span className="registration-label">
                REGISTRATION CONFIRMED
              </span>
              <h3>Your ticket is ready</h3>
              <p>Access granted for this event</p>
            </div>
          </motion.div>
        )}

        {/* ─ Info Grid (About & Schedule) ─ */}
        <div className={`event-info-grid ${!event.schedule?.length ? 'single-col' : ''}`}>

          {/* ─ About ─ */}
          <motion.section 
            className="section about-section" 
            data-step="5"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="section-title">About Event</h2>
            <p className="about-description">
              {event.description || "No description provided for this event."}
            </p>
          </motion.section>

          {/* ─ Schedule ─ */}
          {event.schedule?.filter(item => item.time?.trim() || item.label?.trim() || item.task?.trim()).length > 0 && (
            <motion.section 
              className="section schedule-section" 
              data-step="6"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="section-title">Event Schedule</h2>
              <div className="schedule-timeline">
                {event.schedule.filter(item => item.time?.trim() || item.label?.trim() || item.task?.trim()).map((item, i) => (
                  <div className="timeline-item" key={i}>
                    <div className="timeline-dot" />
                    <div className="timeline-time">{item.time}</div>
                    <div className="timeline-content">{item.label || item.task}</div>
                  </div>
                ))}
              </div>
            </motion.section>
          )}
        </div>

        {/* ─ Prizepool ─ Only show if event has actual prize data or prizePool string */}
        {(() => {
          const prizesList = (event.prizes?.length > 0)
            ? event.prizes
            : (typeof event.prizePool === 'string' && event.prizePool.trim()
                ? [{ amount: event.prizePool.trim(), label: 'Prize Pool' }]
                : []);
          if (prizesList.length === 0) return null;
          return (
            <motion.section 
              className="section prizepool-section" 
              data-step="8"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="section-title">Prizepool and goodies</h2>
              <div className="prize-grid">
                {prizesList.map((p, i) => (
                  <div className="prize-card" key={i}>
                    <div className="prize-icon-circle">
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                        className="trophy-icon">
                        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                        <path d="M4 22h16" />
                        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                        <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                      </svg>
                    </div>
                    <div className="prize-info">
                      <span className="prize-amount">{p.amount || p.amt}</span>
                      <span className="prize-label">{p.label || p.lbl || `Prize ${i + 1}`}</span>
                    </div>
                  </div>
                ))}
              </div>
            </motion.section>
          );
        })()}

        {/* ─ Event Contacts / Point of Contact (POC) ─ */}
        {(() => {
          const contacts = (Array.isArray(event.contactPersons) ? event.contactPersons : [])
            .filter(c => c && (c.name?.trim() || c.phone?.trim() || c.email?.trim()));
          
          const fallbackPOC = (!contacts.length && (event.pocName || event.contactName || event.organizerName || event.coordinatorName))
            ? [{
                name: event.pocName || event.contactName || event.organizerName || event.coordinatorName,
                phone: event.pocPhone || event.contactPhone || event.organizerPhone || event.phone || '',
                email: event.pocEmail || event.contactEmail || event.organizerEmail || event.email || ''
              }]
            : [];

          const displayContacts = contacts.length > 0 ? contacts : fallbackPOC;
          if (!displayContacts.length) return null;

          return (
            <motion.section 
              className="section poc-contact-section" 
              data-step="9"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              style={{
                marginTop: '32px',
                padding: '24px 28px',
                background: '#FDF9F4',
                borderRadius: '24px',
                border: '1.5px solid rgba(139, 90, 43, 0.15)',
                boxShadow: '0 8px 24px rgba(44, 24, 16, 0.05)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                <div style={{
                  width: '36px', height: '36px', borderRadius: '10px',
                  background: 'rgba(139, 90, 43, 0.12)', color: '#8B5A2B',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <PhoneCall size={18} />
                </div>
                <div>
                  <h2 className="section-title" style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#2C1810' }}>
                    Event Contacts & POC
                  </h2>
                  <p style={{ margin: 0, fontSize: '12px', color: '#665147' }}>
                    Reach out directly to the event organizers for queries
                  </p>
                </div>
              </div>

              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '16px'
              }}>
                {displayContacts.map((poc, idx) => (
                  <div key={idx} style={{
                    background: '#FFFFFF',
                    padding: '16px 20px',
                    borderRadius: '16px',
                    border: '1px solid rgba(139, 90, 43, 0.12)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{
                        width: '34px', height: '34px', borderRadius: '50%',
                        background: '#F3E8DC', color: '#8B5A2B',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontWeight: '700', fontSize: '14px', flexShrink: 0
                      }}>
                        {(poc.name || 'P')[0].toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontSize: '15px', fontWeight: '700', color: '#2C1810' }}>
                          {poc.name || `Point of Contact ${idx + 1}`}
                        </div>
                        <div style={{ fontSize: '11px', color: '#8B5A2B', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                          Organizing Team
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {poc.phone && (
                        <a 
                          href={`tel:${poc.phone}`}
                          style={{
                            display: 'flex', alignItems: 'center', gap: '8px',
                            fontSize: '13px', color: '#3D2D26', textDecoration: 'none',
                            fontWeight: '600', background: 'rgba(139, 90, 43, 0.05)',
                            padding: '8px 12px', borderRadius: '10px'
                          }}
                        >
                          <Phone size={14} color="#8B5A2B" />
                          <span>{poc.phone}</span>
                        </a>
                      )}
                      {poc.email && (
                        <a 
                          href={`mailto:${poc.email}`}
                          style={{
                            display: 'flex', alignItems: 'center', gap: '8px',
                            fontSize: '13px', color: '#3D2D26', textDecoration: 'none',
                            fontWeight: '600', background: 'rgba(139, 90, 43, 0.05)',
                            padding: '8px 12px', borderRadius: '10px',
                            wordBreak: 'break-all'
                          }}
                        >
                          <Mail size={14} color="#8B5A2B" />
                          <span>{poc.email}</span>
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </motion.section>
          );
        })()}
      </div>

      {/* ── RIGHT COLUMN (sticky) ── */}
      <aside className="content-right desktop-only">
        {event.enableDirectRegistration !== false ? (
          renderTicketCard()
        ) : (
          <motion.div
            className="fest-hub-side-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              background: '#3D2D26',
              borderRadius: '24px',
              padding: '28px',
              color: '#FDF9F4',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              boxShadow: '0 12px 32px rgba(44, 24, 16, 0.15)',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(232, 213, 189, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#E8D5BD' }}>
                <LucideTicket size={20} />
              </div>
              <div>
                <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.6, fontWeight: '700' }}>FEST HUB</span>
                <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#FDF9F4' }}>Multi-Event Festival</h4>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: '13px', lineHeight: '1.5', color: 'rgba(253, 249, 244, 0.75)' }}>
              Direct ticket purchasing for this fest container is disabled. Explore and register for individual sub-events below.
            </p>
            {subEvents.length > 0 && (
              <button
                type="button"
                onClick={() => document.querySelector('.sub-events-section')?.scrollIntoView({ behavior: 'smooth' })}
                style={{
                  background: '#E8D5BD',
                  color: '#2C1810',
                  border: 'none',
                  borderRadius: '12px',
                  padding: '12px 18px',
                  fontWeight: '800',
                  fontSize: '13px',
                  cursor: 'pointer',
                  letterSpacing: '0.5px',
                  textTransform: 'uppercase'
                }}
              >
                View {subEvents.length} Sub-Event{subEvents.length > 1 ? 's' : ''}
              </button>
            )}
          </motion.div>
        )}


        {/* Organizer for Desktop */}
        <motion.section 
          className="organizer-section desktop-only"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <div className="organizer-info" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {event.organizerLogo && (
              <img src={getImageUrl(event.organizerLogo)} alt="Organizer Logo" style={{ width: '40px', height: '40px', borderRadius: '8px', objectFit: 'contain' }} />
            )}
            <div>
              <p className="organizer-label">HOSTED BY</p>
              <p className="organizer-name" style={{ fontSize: '20px' }}>{event.club_name || "Host Institute"}</p>
            </div>
          </div>
          <button className="follow-btn">
            <span className="plus-icon">+</span> Follow
          </button>
        </motion.section>

      </aside>
    </div>

      {/* Organizer for Mobile - Appears at the very bottom after the form */ }
  <div className="mobile-only-organizer-container">
    <motion.section 
      className="organizer-section"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
    >
      <div className="organizer-info" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {event.organizerLogo && (
          <img src={getImageUrl(event.organizerLogo)} alt="Organizer Logo" style={{ width: '40px', height: '40px', borderRadius: '8px', objectFit: 'contain' }} />
        )}
        <div>
          <p className="organizer-label">HOSTED BY</p>
          <p className="organizer-name" style={{ fontSize: '20px' }}>{event.club_name || "Host Institute"}</p>
        </div>
      </div>
      <button className="follow-btn">
        <span className="plus-icon">+</span> Follow
      </button>
    </motion.section>
  </div>

  {/* ══ MOBILE STICKY BAR ══════════════════════════════════ */ }
  <div className="sticky-register">
    <div className="sticky-register-copy">
      <span className="sticky-register-label">{totalPayable > 0 ? currencyFormatter.format(totalPayable) : 'FREE'}</span>
      <span className="sticky-register-meta">{isRegistered ? 'Your pass is ready' : venue}</span>
    </div>
    <button
      className={`get-ticket-btn sticky-register-btn ${isRegistered ? 'success' : ''}`}
      onClick={isRegistered ? () => exitNavigate('/my-events') : handleRegister}
      disabled={registering || (!isRegistered && (isRegistrationClosed || isSiblingLocked || !eligibility.eligible || isFull))}
      style={!isRegistered ? { background: (isRegistrationClosed || isSiblingLocked || !eligibility.eligible || isFull) ? '#ccc' : themeColor, color: (isRegistrationClosed || isSiblingLocked || !eligibility.eligible || isFull) ? '#666' : '#fff', cursor: (isRegistrationClosed || isSiblingLocked || !eligibility.eligible || isFull) ? 'not-allowed' : 'pointer' } : {}}
    >
      <span>
        {registering ? 'Submitting Request...' :
          isRegistered ? (userRegistration?.status === 'pending_approval' ? 'PENDING APPROVAL' : 'OPEN PASS') :
            isRegistrationClosed ? 'Registration Closed' :
              isSiblingLocked ? 'Registration Locked' :
                !eligibility.eligible ? 'Not Eligible' :
                  isFull ? 'Capacity Full' :
                    Boolean(event.approvalRequired || event.approval_required || event.requiresApproval) ? 'Request Approval' :
                      event.is_paid ? 'Buy Ticket' : 'Get Ticket'}
      </span>
    </button>
  </div>
  {/* ══ PREMIUM REGISTRATION TOAST ══ */}
  <AnimatePresence>
    {showRegistrationToast && (
      <motion.div
        className="reg-toast-overlay"
        initial={{ opacity: 0, y: -20, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -16, scale: 0.92 }}
        transition={{ type: 'spring', damping: 22, stiffness: 300 }}
      >
        <div className="reg-toast-shimmer" />
        <div className="reg-toast-content">
          <div className="reg-toast-icon-wrap">
            <svg className="reg-toast-check" viewBox="0 0 20 20" fill="none">
              <path
                d="M4 10l4.5 4.5L16 6"
                stroke="currentColor"
              />
            </svg>
          </div>
          <div className="reg-toast-text">
            <div className="reg-toast-title">
              {userRegistration?.status === 'pending_approval' ? 'Request Submitted ⏳' : 'Registration Confirmed'}
            </div>
            <div className="reg-toast-subtitle">
              {userRegistration?.status === 'pending_approval' ? 'Pending host approval · Check My Events' : 'Your pass is ready · Check My Events'}
            </div>
          </div>
          <button className="reg-toast-close" onClick={() => setShowRegistrationToast(false)}>
            <svg viewBox="0 0 12 12" fill="none" width="10" height="10">
              <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
          </button>
        </div>
      </motion.div>
    )}
  </AnimatePresence>

  {/* ══ PREMIUM FEEDBACK MODAL ══ */}
  <AnimatePresence>
    {showFeedbackModal && (
      <motion.div
        className="pfb-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        onClick={() => setShowFeedbackModal(false)}
      >
        <motion.div
          className="pfb-modal"
          initial={{ opacity: 0, y: 48, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.95 }}
          transition={{ type: 'spring', damping: 24, stiffness: 300 }}
          onClick={e => e.stopPropagation()}
        >
          <div className="pfb-top-bar" />

          <AnimatePresence mode="wait">
            {!feedbackSubmitted ? (
              <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <button className="pfb-close" onClick={() => setShowFeedbackModal(false)}>
                  <svg viewBox="0 0 12 12" fill="none" width="11" height="11">
                    <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                  </svg>
                </button>

                <div className="pfb-header">
                  <div className="pfb-eyebrow">Hubverse · Post-Registration</div>
                  <h2 className="pfb-title">How was your experience?</h2>
                  <p className="pfb-sub">Takes 10 seconds. Helps us improve.</p>
                </div>

                <div className="pfb-rating-row">
                  {[
                    { value: 1, label: "Poor" },
                    { value: 2, label: "Fair" },
                    { value: 3, label: "Good" },
                    { value: 4, label: "Great" },
                    { value: 5, label: "Excellent" },
                  ].map(({ value, label }) => (
                    <motion.button
                      key={value}
                      className={`pfb-rating-btn ${feedbackAnswers.rating === value ? 'pfb-active' : ''}`}
                      onClick={() => setFeedbackAnswers(a => ({ ...a, rating: value }))}
                      animate={feedbackAnswers.rating === value
                        ? { y: -3, scale: 1.06 }
                        : { y: 0, scale: 1 }
                      }
                      whileHover={{ y: -2, scale: 1.04 }}
                      whileTap={{ scale: 0.93 }}
                      transition={{ type: 'spring', damping: 16, stiffness: 320 }}
                    >
                      <span className="pfb-rating-num">{value}</span>
                      <span className="pfb-rating-label">{label}</span>
                      {feedbackAnswers.rating === value && (
                        <motion.div
                          className="pfb-active-bar"
                          layoutId="activeBar"
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ type: 'spring', damping: 18, stiffness: 300 }}
                        />
                      )}
                    </motion.button>
                  ))}
                </div>

                <div className="pfb-textarea-wrap">
                  <textarea
                    className="pfb-textarea"
                    placeholder="Any thoughts? (optional)"
                    rows={3}
                    value={feedbackAnswers.comment || ""}
                    onChange={e => setFeedbackAnswers(a => ({ ...a, comment: e.target.value }))}
                  />
                </div>

                <motion.button
                  className="pfb-submit"
                  disabled={!feedbackAnswers.rating || feedbackSubmitting}
                  onClick={async () => {
                    if (!feedbackAnswers.rating) return;
                    setFeedbackSubmitting(true);
                    try {
                      // Stable per-browser id for anonymous visitors, so repeat
                      // submissions from the same device dedup instead of piling up.
                      let uid = auth.currentUser?.uid;
                      if (!uid) {
                        uid = localStorage.getItem("hv_anon_id");
                        if (!uid) {
                          uid = "anon_" + crypto.randomUUID();
                          localStorage.setItem("hv_anon_id", uid);
                        }
                      }
                      // Deterministic per (user, event) doc id: resubmitting overwrites
                      // the existing entry instead of creating a duplicate row.
                      await setDoc(doc(db, "platform_feedback", `${uid}_${eventId}`), {
                        uid,
                        context: "post_registration",
                        eventId,
                        rating: feedbackAnswers.rating,
                        comment: feedbackAnswers.comment || "",
                        timestamp: serverTimestamp()
                      });
                    } catch(e) { console.warn("Feedback save error:", e); }
                    setFeedbackSubmitting(false);
                    setFeedbackSubmitted(true);
                  }}
                  whileHover={feedbackAnswers.rating ? { y: -2 } : {}}
                  whileTap={feedbackAnswers.rating ? { scale: 0.97 } : {}}
                  transition={{ type: 'spring', damping: 16, stiffness: 280 }}
                >
                  <span>{feedbackSubmitting ? "Sending..." : "Send Feedback"}</span>
                  {!feedbackSubmitting && (
                    <svg viewBox="0 0 16 16" fill="none" width="14" height="14">
                      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                </motion.button>
              </motion.div>
            ) : (
              <motion.div
                key="thanks"
                className="pfb-success"
                initial={{ opacity: 0, scale: 0.92, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', damping: 18, stiffness: 260 }}
              >
                <motion.div
                  className="pfb-success-check"
                  initial={{ scale: 0, rotate: -15 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', damping: 12, stiffness: 280 }}
                >
                  <svg viewBox="0 0 40 40" fill="none" width="40" height="40">
                    <motion.path
                      d="M8 20l8 8L32 12"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ delay: 0.15, duration: 0.5, ease: 'easeOut' }}
                    />
                  </svg>
                </motion.div>
                <h3 className="pfb-success-title">Thank you</h3>
                <p className="pfb-success-sub">Your feedback was received.</p>
                <motion.button
                  className="pfb-done-btn"
                  onClick={() => setShowFeedbackModal(false)}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                >
                  Done
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>

  {/* DAILY EVENT FEEDBACK BUTTON */ }
  {
    isDailyActive && (
      <motion.button
        className="daily-feedback-fab"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => navigate(`/feedback/${eventId}/${todayKey}`)}
      >
        <span className="fab-icon"></span>
        <span className="fab-text">Give Today's Feedback</span>
      </motion.button>
    )
  }

      <ScheduleModal 
        isOpen={isScheduleModalOpen} 
        onClose={() => setIsScheduleModalOpen(false)} 
        eventId={eventId} 
      />
      {isQrModalOpen && (
        <QrModal
          event={{
            ...event,
            ...(userRegistration || {}),
            ticketId: userRegistration?.ticketId || userRegistration?.regId || userRegistration?.id,
            title: event?.title || event?.name
          }}
          onClose={() => setIsQrModalOpen(false)}
        />
      )}
    </div >
  );
};

export default EventRegistration;