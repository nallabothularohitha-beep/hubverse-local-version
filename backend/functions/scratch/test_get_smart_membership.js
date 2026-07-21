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

const getSmartMembership = (a) => {
    let m = a.membershipType || a.registration_data?.membershipType;
    if (m) {
        const upperM = String(m).toUpperCase();
        if (upperM.includes('NON IEEE') || upperM.includes('NON-IEEE') || upperM.includes('STANDARD PUBLIC') || upperM.includes('PUBLIC')) {
            m = null;
        }
    }
    if (!m || m === "Standard Public") {
        const customData = a.registration_data || {};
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

async function run() {
  const eventId = 'AQkCxvvKNMZZ6C1diUZ4';
  const snap = await db.collection('registrations')
    .where('eventId', '==', eventId)
    .get();

  const stats = {};
  snap.forEach(doc => {
    const a = doc.data();
    const m = getSmartMembership(a);
    stats[m] = (stats[m] || 0) + 1;
  });

  console.log("MEMBERSHIP SEGMENTATION:", JSON.stringify(stats, null, 2));
  
  // Also print total count
  const total = Object.values(stats).reduce((sum, v) => sum + v, 0);
  console.log("TOTAL REGISTRATIONS COUNTED:", total);
}

run();
