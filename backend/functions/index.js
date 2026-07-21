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

// Initialize Admin SDK (must happen before any module uses db)
admin.initializeApp();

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
