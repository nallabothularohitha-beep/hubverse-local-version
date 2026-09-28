/**
 * index.js — Hubverse Cloud Functions Entry Point
 *
 * ARCHITECTURE: Modular split for faster cold starts and maintainability.
 * Each domain module (auth, payments, registration, admin) is loaded
 * independently. Firebase only loads the code for the function being invoked.
 *
 * Module Map:
 *   lib/helpers.js       — Shared utilities (db, DataCipher, checkIsAdmin, etc.)
 *   lib/auth.js          — sendOTP, verifyOTP, linkPasswordToExistingAccount
 *   lib/payments.js      — createRazorpayOrder, verifyRazorpayPayment, razorpayWebhook
 *   lib/registration.js  — confirmRegistration
 *   lib/admin.js         — enrichProfile, fetchInstituteConfig, sendEmail, exploreUsers, promoteAdmin
 */

const admin = require("firebase-admin");

// Initialize Admin SDK idempotently (must happen before any module uses db)
if (!admin.apps.length) {
  admin.initializeApp();
}

// ─── Auth Functions ────────────────────────────────────────────────
const auth = require("./lib/auth");
exports.sendOTP = auth.sendOTP;
exports.verifyOTP = auth.verifyOTP;
exports.linkPasswordToExistingAccount = auth.linkPasswordToExistingAccount;

// ─── Payment Functions ─────────────────────────────────────────────
const payments = require("./lib/payments");
exports.createRazorpayOrder = payments.createRazorpayOrder;
exports.verifyRazorpayPayment = payments.verifyRazorpayPayment;
exports.razorpayWebhook = payments.razorpayWebhook;
exports.syncMissedPayments = payments.syncMissedPayments;
exports.verifyPayment = payments.verifyPayment;

const refundApproval = require("./lib/refund_approval");
exports.requestRefund = refundApproval.requestRefund;
exports.approveRefundRequest = refundApproval.approveRefundRequest;
exports.rejectRefundRequest = refundApproval.rejectRefundRequest;
exports.checkPaymentRefundStatus = refundApproval.checkPaymentRefundStatus;
exports.cleanBadIeeeRefunds = refundApproval.cleanBadIeeeRefunds;
exports.setRazorpaySecretConfig = refundApproval.setRazorpaySecretConfig;

// ─── Registration Functions ────────────────────────────────────────
const registration = require("./lib/registration");
exports.confirmRegistration = registration.confirmRegistration;
exports.syncRegistrationCount = registration.syncRegistrationCount;

// ─── Admin Functions ───────────────────────────────────────────────
const adminFns = require("./lib/admin");
exports.enrichProfile = adminFns.enrichProfile;
exports.fetchInstituteConfig = adminFns.fetchInstituteConfig;
exports.sendEmail = adminFns.sendEmail;
exports.exploreUsers = adminFns.exploreUsers;
exports.promoteAdmin = adminFns.promoteAdmin;
exports.decryptBatch = adminFns.decryptBatch;

// ─── Maintenance Functions ──────────────────────────────────────────
const maintenance = require("./lib/maintenance");
exports.cleanupLocalhostUrls = maintenance.cleanupLocalhostUrls;

// ─── SEO Functions ──────────────────────────────────────────────────
const seo = require("./lib/seo");
exports.shareEvent = seo.shareEvent;

// ─── REST API Endpoints ─────────────────────────────────────────────
const eventsApi = require("./lib/eventsApi");
exports.eventSettingsApi = eventsApi.eventSettingsApi;
exports.api = eventsApi.eventSettingsApi;

// ─── Super Admin Services ───────────────────────────────────────────
const dashboard = require("./lib/admin_services/dashboard");
exports.getDashboardStats = dashboard.getDashboardStats;
exports.getActivityFeed = dashboard.getActivityFeed;

const audit = require("./lib/admin_services/audit");
exports.getAuditLogs = audit.getAuditLogs;

const institutes = require("./lib/admin_services/institutes");
exports.listInstitutes = institutes.listInstitutes;
exports.createInstitute = institutes.createInstitute;

const users = require("./lib/admin_services/users");
exports.listUsers = users.listUsers;
exports.getAdminUserRegistry = users.getAdminUserRegistry;
exports.updateUserRole = users.updateUserRole;
exports.createUserIdentity = users.createUserIdentity;

const timetable = require("./lib/admin_services/timetable");
exports.createTimetable = timetable.createTimetable;
exports.updateTimetable = timetable.updateTimetable;
exports.updateScheduleSlot = timetable.updateScheduleSlot;
exports.deleteTimetable = timetable.deleteTimetable;
exports.duplicateTimetable = timetable.duplicateTimetable;
exports.publishTimetable = timetable.publishTimetable;
exports.archiveTimetable = timetable.archiveTimetable;
exports.listTimetables = timetable.listTimetables;
exports.getTimetable = timetable.getTimetable;
exports.getFacultyByClass = timetable.getFacultyByClass;
exports.getAcademicConfig = timetable.getAcademicConfig;
exports.updateAcademicConfig = timetable.updateAcademicConfig;

const eventsApproval = require("./lib/admin_services/events_approval");
exports.notifyOnEventRequest = eventsApproval.notifyOnEventRequest;
exports.notifyOnEventStatusChange = eventsApproval.notifyOnEventStatusChange;
