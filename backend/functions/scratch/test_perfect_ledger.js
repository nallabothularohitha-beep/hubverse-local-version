const admin = require('firebase-admin');
const serviceAccount = require('/Users/pavan/Downloads/Hubverse_Backend_FINAL/functions/hubverse-8d4e2-firebase-adminsdk-fbsvc-a5c6861c71.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();

const cleanLabel = (str) => {
    if (!str) return "";
    return str
        .replace(/\s+/g, ' ')
        .replace(/\b(\w+)\s+\1\b/ig, '$1') // Deduplicate double words like STUDENT STUDENT
        .trim()
        .toUpperCase();
};

const getSmartMembership = (a, customQuestions) => {
    let m = null;
    const customData = a.registration_data || {};

    // 1. Target the exact custom question: "Which section you belong to?"
    const sectionQuestion = customQuestions.find(q => 
        q.text && (q.text.toLowerCase().includes('section') || q.text.toLowerCase().includes('belong to'))
    );
    if (sectionQuestion) {
        m = customData[`custom_${sectionQuestion.id}`] || customData[sectionQuestion.id];
    }

    // 2. Fallback to ticket type
    if (!m) {
        m = a.membershipType || a.registration_data?.membershipType;
    }

    // 3. Fallback to scanning fields
    if (!m || m === "Standard Public") {
        const smartKey = Object.keys(customData).find(k => 
            k.toLowerCase().includes('section') || k.toLowerCase().includes('membership') || k.toLowerCase().includes('ieee')
        );
        if (smartKey && customData[smartKey]) {
            m = String(customData[smartKey]);
        } else {
            const ieeeVal = Object.values(customData).find(v => 
                String(v).toUpperCase().includes('IEEE') || String(v).toUpperCase().includes('SECTION')
            );
            if (ieeeVal) m = String(ieeeVal);
        }
    }

    const label = (m && String(m).length < 50) ? String(m) : "Standard Public";
    const cleaned = cleanLabel(label);
    if (cleaned.includes('NON IEEE') || cleaned.includes('NON-IEEE') || cleaned.includes('STANDARD PUBLIC') || cleaned.includes('PUBLIC')) {
        return "STANDARD PUBLIC";
    }
    return cleaned;
};

function decrypt(token) {
  if (!token) return "";
  const tokenStr = String(token);
  if (!tokenStr.startsWith("v2:") || tokenStr.substring(3).includes(":")) return token;
  try {
    const scrambled = tokenStr.substring(3);
    const decoded = Buffer.from(scrambled, 'base64').toString('binary');
    const decrypted = Array.from(decoded)
        .map(char => String.fromCharCode(char.charCodeAt(0) ^ 0x42))
        .join('');
    return decrypted;
  } catch (e) {
    return token;
  }
}

async function run() {
  const eventId = 'AQkCxvvKNMZZ6C1diUZ4';
  
  // Get custom questions & pricing table
  const eventDoc = await db.collection('events').doc(eventId).get();
  const eventData = eventDoc.data();
  const customQuestions = eventData.customQuestions || [];
  const pricingTable = eventData.membershipPricing || eventData.config?.membershipPricing || [];

  const snap = await db.collection('registrations')
    .where('eventId', '==', eventId)
    .get();

  const membershipStats = {};
  const detailedPriceBreakdown = {};

  snap.forEach(doc => {
    const data = doc.data();
    
    // Decrypt fields
    const a = {
      ...data,
      membershipType: decrypt(data.membershipType),
      registration_data: {}
    };
    if (data.registration_data) {
      for (const [k, v] of Object.entries(data.registration_data)) {
        a.registration_data[k] = decrypt(v);
      }
    }

    // Only count approved/success/paid registrations
    const isPaid = a.paid || a.status === 'approved' || a.paymentStatus === 'Success' || a.paymentStatus === 'cash';
    if (isPaid) {
      // 1. Membership Segmentation
      const m = getSmartMembership(a, customQuestions);
      if (m && m !== "STANDARD PUBLIC") { // Exclude STANDARD PUBLIC!
        membershipStats[m] = (membershipStats[m] || 0) + 1;
      }

      // 2. Revenue Ledger
      const rawPrice = Number(a.basePrice || a.finalPrice || 0);
      const netPrice = Math.ceil(rawPrice * 0.97);
      let pLabel = "";

      // A. Price-Point Match (Highest Confidence!)
      if (rawPrice > 0) {
          const match = pricingTable.find(m => Math.abs(Number(m.price) - rawPrice) < 5 || Math.abs(Number(m.price) - netPrice) < 5);
          if (match) pLabel = match.label || match.category;
      }

      // B. Direct Link Check
      if (!pLabel) {
          const mId = a.membershipId || a.registration_data?.membershipId;
          if (mId && mId !== 'standard') {
              const match = pricingTable.find(m => m.id === mId || m._id === mId);
              if (match) pLabel = match.label || match.category;
          }
      }

      // C. Direct Label Inheritance
      if (!pLabel && a.membershipType && a.membershipType !== 'Standard Public') {
          pLabel = a.membershipType;
      }

      // D. Logistic Inheritance Fallback
      if (!pLabel || pLabel === "Standard Public") {
          const smartM = getSmartMembership(a, customQuestions);
          if (smartM && smartM !== "Standard Public") pLabel = smartM;
      }

      let finalLabel = cleanLabel(pLabel || "Standard Public");
      if (finalLabel.includes("NON IEEE") || finalLabel.includes("NON-IEEE") || finalLabel.includes("STANDARD PUBLIC") || finalLabel.includes("PUBLIC")) {
          finalLabel = "STANDARD PUBLIC";
      }
      
      const key = `${netPrice}|${finalLabel}`;
      detailedPriceBreakdown[key] = (detailedPriceBreakdown[key] || 0) + 1;
    }
  });

  console.log("=== MEMBERSHIP SEGMENTATION ===");
  console.log(JSON.stringify(membershipStats, null, 2));

  console.log("\n=== REVENUE LEDGER ===");
  console.log(JSON.stringify(detailedPriceBreakdown, null, 2));
}

run();
