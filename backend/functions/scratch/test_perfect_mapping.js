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
    const rawPrice = Number(a.basePrice || a.finalPrice || 0);
    const netPrice = Math.ceil(rawPrice * 0.97);

    // If they paid the Non-IEEE price (600 rupees, net price >= 580) or their ticket type is Non-IEEE:
    const isNonIeeeTicket = (netPrice >= 580) || 
                            (a.membershipType && (a.membershipType.toUpperCase().includes('NON IEEE') || a.membershipType.toUpperCase().includes('NON-IEEE')));

    if (isNonIeeeTicket) {
        return "STANDARD PUBLIC";
    }

    let m = null;
    const customData = a.registration_data || {};

    // 1. Prioritize finding the exact question "Which section you belong to?" or "section"
    const sectionQuestion = customQuestions.find(q => 
        q.text && (q.text.toLowerCase().includes('section') || q.text.toLowerCase().includes('belong to'))
    );
    if (sectionQuestion) {
        m = customData[`custom_${sectionQuestion.id}`] || customData[sectionQuestion.id];
    }

    // 2. Fallback to ticket type or other fields if not found
    if (!m) {
        m = a.membershipType || a.registration_data?.membershipType;
    }

    // 3. Fallback to general custom field scan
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
  
  // Get custom questions
  const eventDoc = await db.collection('events').doc(eventId).get();
  const eventData = eventDoc.data();
  const customQuestions = eventData.customQuestions || [];

  const snap = await db.collection('registrations')
    .where('eventId', '==', eventId)
    .get();

  const stats = {};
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
      const m = getSmartMembership(a, customQuestions);
      stats[m] = (stats[m] || 0) + 1;
    }
  });

  console.log("MEMBERSHIP SEGMENTATION (PAID):", JSON.stringify(stats, null, 2));
  
  const total = Object.values(stats).reduce((sum, v) => sum + v, 0);
  console.log("TOTAL REGISTRATIONS COUNTED:", total);
}

run();
