const admin = require("firebase-admin");
const Razorpay = require("razorpay");

if (!admin.apps.length) {
  admin.initializeApp({
    projectId: "hubverse-8d4e2"
  });
}

const db = admin.firestore();

async function inspectIEEE() {
  console.log("=================== IEEE REFUND INVESTIGATION ===================");

  // 1. Find IEEE event(s)
  const eventsSnap = await db.collection("events").get();
  const ieeeEvents = [];
  eventsSnap.docs.forEach(doc => {
    const d = doc.data();
    const title = (d.title || d.name || "").toLowerCase();
    if (title.includes("ieee") || doc.id.toLowerCase().includes("ieee")) {
      ieeeEvents.push({ id: doc.id, title: d.title || d.name, hostUid: d.hostUid || d.createdBy });
    }
  });

  console.log("\n1. IEEE EVENTS FOUND:", ieeeEvents);

  const ieeeEventIds = ieeeEvents.map(e => e.id);

  // 2. Fetch all registrations for IEEE event(s)
  const regSnap = await db.collection("registrations").get();
  const ieeeRegs = [];
  regSnap.docs.forEach(doc => {
    const d = doc.data();
    if (ieeeEventIds.includes(d.eventId) || (d.eventTitle || "").toLowerCase().includes("ieee")) {
      ieeeRegs.push({
        id: doc.id,
        paymentId: d.paymentId,
        eventId: d.eventId,
        eventTitle: d.eventTitle,
        email: d.email || d.userEmail,
        status: d.status,
        paymentStatus: d.paymentStatus,
        refundStatus: d.refundStatus,
        finalPrice: d.finalPrice,
        paid: d.paid,
        createdAt: d.createdAt
      });
    }
  });

  console.log(`\n2. IEEE REGISTRATIONS (${ieeeRegs.length}):`);
  console.log(JSON.stringify(ieeeRegs, null, 2));

  // 3. Fetch all refund_requests documents
  const reqSnap = await db.collection("refund_requests").get();
  console.log(`\n3. ALL REFUND_REQUESTS DOCS (${reqSnap.docs.length}):`);
  reqSnap.docs.forEach(doc => {
    console.log(`Doc ID: ${doc.id}`);
    console.log(JSON.stringify(doc.data(), null, 2));
  });

  // 4. Fetch all refunds collection documents
  const refundsSnap = await db.collection("refunds").get();
  console.log(`\n4. ALL REFUNDS DOCS (${refundsSnap.docs.length}):`);
  refundsSnap.docs.forEach(doc => {
    console.log(`Doc ID: ${doc.id}`);
    console.log(JSON.stringify(doc.data(), null, 2));
  });

  // 5. Fetch all refund_logs documents
  const logsSnap = await db.collection("refund_logs").get();
  console.log(`\n5. ALL REFUND_LOGS DOCS (${logsSnap.docs.length}):`);
  logsSnap.docs.forEach(doc => {
    console.log(`Doc ID: ${doc.id}`);
    console.log(JSON.stringify(doc.data(), null, 2));
  });

  // 6. Check Razorpay live status for IEEE paymentIds
  const keyId = (process.env.HUB_RZP_KEY_ID || "rzp_live_SnKtVKMptFKVlN").trim();
  const configSnap = await db.collection("metadata").doc("global_config").get();
  let keySecret = (process.env.HUB_RZP_KEY_SECRET || "").trim();
  if (!keySecret && configSnap.exists) {
    const data = configSnap.data();
    keySecret = (data.HUB_RZP_KEY_SECRET || data.razorpay_secret || data.razorpay_key_secret || data.RAZORPAY_KEY_SECRET || "").trim();
  }

  if (keyId && keySecret) {
    const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
    for (const reg of ieeeRegs) {
      if (reg.paymentId) {
        try {
          const payDetails = await rzp.payments.fetch(reg.paymentId);
          console.log(`\nRAZORPAY STATUS FOR ${reg.paymentId} (${reg.email}):`, {
            id: payDetails.id,
            amount: payDetails.amount / 100,
            status: payDetails.status,
            amount_refunded: payDetails.amount_refunded / 100,
            refund_status: payDetails.refund_status
          });
        } catch (err) {
          console.log(`RAZORPAY ERROR FOR ${reg.paymentId}:`, err.message);
        }
      }
    }
  }

  process.exit(0);
}

inspectIEEE().catch(err => {
  console.error("Fatal Error:", err);
  process.exit(1);
});
