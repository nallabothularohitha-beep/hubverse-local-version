const admin = require("firebase-admin");
const Razorpay = require("razorpay");

if (!admin.apps.length) {
  admin.initializeApp({
    projectId: "hubverse-8d4e2"
  });
}

const db = admin.firestore();

async function run() {
  const targetPaymentId = "pay_Th7ZxoVm49teR5";
  console.log(`\n=================== DIAGNOSTIC FOR ${targetPaymentId} ===================\n`);

  // 1. Check registrations collection
  const regSnap = await db.collection("registrations").get();
  let foundRegs = [];
  regSnap.docs.forEach(doc => {
    const d = doc.data();
    if (
      d.paymentId === targetPaymentId ||
      doc.id.includes(targetPaymentId) ||
      d.email === "devilagent1234@gmail.com" ||
      d.userEmail === "devilagent1234@gmail.com"
    ) {
      foundRegs.push({ id: doc.id, status: d.status, paymentStatus: d.paymentStatus, refundStatus: d.refundStatus, paid: d.paid, name: d.name || d.userName, email: d.email || d.userEmail });
    }
  });
  console.log("1. REGISTRATIONS FOUND:", JSON.stringify(foundRegs, null, 2));

  // 2. Check refunds collection
  const refundSnap = await db.collection("refunds").get();
  let foundRefunds = [];
  refundSnap.docs.forEach(doc => {
    const d = doc.data();
    if (d.paymentId === targetPaymentId || d.registrationId === targetPaymentId || (foundRegs.some(r => r.id === d.registrationId))) {
      foundRefunds.push({ id: doc.id, data: d });
    }
  });
  console.log("\n2. REFUNDS COLLECTION DOCUMENTS:", JSON.stringify(foundRefunds, null, 2));

  // 3. Check refund_logs collection
  const logSnap = await db.collection("refund_logs").get();
  let foundLogs = [];
  logSnap.docs.forEach(doc => {
    const d = doc.data();
    if (doc.id === targetPaymentId || d.paymentId === targetPaymentId) {
      foundLogs.push({ id: doc.id, data: d });
    }
  });
  console.log("\n3. REFUND_LOGS DOCUMENTS:", JSON.stringify(foundLogs, null, 2));

  // 4. Check refund_requests collection
  const reqSnap = await db.collection("refund_requests").get();
  let foundReqs = [];
  reqSnap.docs.forEach(doc => {
    const d = doc.data();
    if (d.paymentId === targetPaymentId || (foundRegs.some(r => r.id === d.registrationId))) {
      foundReqs.push({ id: doc.id, status: d.status, data: d });
    }
  });
  console.log("\n4. REFUND_REQUESTS DOCUMENTS:", JSON.stringify(foundReqs, null, 2));

  // 5. Razorpay Live Status
  try {
    const keyId = (process.env.HUB_RZP_KEY_ID || "rzp_live_SnKtVKMptFKVlN").trim();
    const configSnap = await db.collection("metadata").doc("global_config").get();
    let keySecret = (process.env.HUB_RZP_KEY_SECRET || "").trim();
    if (!keySecret && configSnap.exists) {
      const data = configSnap.data();
      keySecret = (data.HUB_RZP_KEY_SECRET || data.razorpay_secret || data.razorpay_key_secret || data.RAZORPAY_KEY_SECRET || "").trim();
    }

    if (keyId && keySecret) {
      const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
      const payDetails = await rzp.payments.fetch(targetPaymentId);
      console.log("\n5. RAZORPAY LIVE STATUS:", {
        id: payDetails.id,
        amount: payDetails.amount / 100,
        currency: payDetails.currency,
        status: payDetails.status,
        amount_refunded: payDetails.amount_refunded / 100,
        refund_status: payDetails.refund_status
      });

      // If there are refunds on this payment
      if (payDetails.amount_refunded > 0) {
        const refundsList = await rzp.payments.fetchRefunds(targetPaymentId);
        console.log("\n6. RAZORPAY REFUNDS DETAIL LIST:", JSON.stringify(refundsList, null, 2));
      }
    } else {
      console.log("\n5. RAZORPAY API: Missing keySecret.");
    }
  } catch (rzpErr) {
    console.error("\n5. RAZORPAY API ERROR:", rzpErr.message);
  }

  process.exit(0);
}

run().catch(err => {
  console.error("Error:", err);
  process.exit(1);
});
