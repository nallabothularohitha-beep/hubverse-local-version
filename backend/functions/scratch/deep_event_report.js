const fs = require('fs');
const path = require('path');

const events = JSON.parse(fs.readFileSync(path.join(__dirname, 'events_dump.json'), 'utf8'));
const registrations = JSON.parse(fs.readFileSync(path.join(__dirname, 'registrations_dump.json'), 'utf8'));
const orders = JSON.parse(fs.readFileSync(path.join(__dirname, 'orders_dump.json'), 'utf8'));
const payments = JSON.parse(fs.readFileSync(path.join(__dirname, 'payments_dump.json'), 'utf8'));

// Decryption helper for encrypted registration_data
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

// Map events
const eventMap = {};
events.forEach(e => {
  eventMap[e._id] = {
    ...e,
    source: 'events_collection'
  };
});

// Also check any distinct event referenced in registrations
registrations.forEach(r => {
  if (r.eventId && !eventMap[r.eventId]) {
    eventMap[r.eventId] = {
      _id: r.eventId,
      title: r.event_title || r.title || `Legacy Event (${r.eventId})`,
      date: r.event_date || 'N/A',
      source: 'registrations_only'
    };
  }
});

const report = [];

for (const [eventId, ev] of Object.entries(eventMap)) {
  const evRegs = registrations.filter(r => r.eventId === eventId);
  const evOrders = orders.filter(o => o.eventId === eventId);
  
  // Find associated payments
  const regPaymentIds = new Set(evRegs.map(r => r.paymentId).filter(Boolean));
  const evPayments = payments.filter(p => p.eventId === eventId || regPaymentIds.has(p._id) || regPaymentIds.has(p.paymentId));

  // Registrations breakdown
  let successfulRegs = 0;
  let pendingRegs = 0;
  let cancelledRegs = 0;
  let refundedRegs = 0;

  // Attendance / Footfall breakdown
  let attendedCount = 0;
  let foodRedeemedCount = 0;
  let vehiclePassUsedCount = 0;
  let exitedCount = 0;
  const attendeeList = [];

  // Revenue breakdown
  let totalRevenueCalculated = 0;
  let totalBaseRevenue = 0;
  let totalTaxPlatformFee = 0;
  let totalRefundedAmount = 0;
  const pricingTiers = {};

  evRegs.forEach(r => {
    const isPaid = r.paid === true || r.paymentStatus === 'captured' || r.paymentStatus === 'success';
    const isRefunded = r.status === 'refunded' || r.refundStatus === 'refunded' || r.refundStatus === 'processed';
    const isApproved = r.status === 'approved' || r.status === 'confirmed' || r.status === 'completed' || r.status === 'registered' || isPaid;

    if (isRefunded) {
      refundedRegs++;
    } else if (isApproved) {
      successfulRegs++;
    } else if (r.status === 'cancelled' || r.status === 'rejected') {
      cancelledRegs++;
    } else {
      pendingRegs++;
    }

    // Footfall
    if (r.attended === true || r.checkedIn === true) {
      attendedCount++;
      attendeeList.push({
        id: r._id,
        name: r.name || r.userName || 'Unknown',
        email: r.email || r.userEmail || 'N/A',
        attendedAt: r.attendedAt || 'N/A',
        scannedBy: r.scannedByName || r.scannedByEmail || 'N/A'
      });
    }
    if (r.foodScanned === true) foodRedeemedCount++;
    if (r.vehicleScanned === true) vehiclePassUsedCount++;
    if (r.exited === true) exitedCount++;

    // Revenue
    const finalPrice = Number(r.finalPrice || r.amount || 0);
    const basePrice = Number(r.basePrice || (finalPrice > 0 ? Math.round(finalPrice / 1.027) : 0));
    
    if (isApproved || isPaid) {
      if (isRefunded) {
        totalRefundedAmount += finalPrice;
      } else {
        totalRevenueCalculated += finalPrice;
        totalBaseRevenue += basePrice;
      }
      
      const membership = r.membershipType || r.tier || (basePrice > 0 ? `Paid (₹${basePrice})` : 'Free');
      pricingTiers[membership] = (pricingTiers[membership] || 0) + 1;
    }
  });

  // Check event-level pricing configuration
  const eventPricing = ev.pricing || ev.ticketPricing || ev.tiers || null;
  const isPaidEvent = totalRevenueCalculated > 0 || (ev.isPaid === true) || (ev.price && ev.price > 0) || (ev.entryFee && ev.entryFee > 0);

  // Traffic / Load Metrics
  // 1. Total web views/impressions tracked on the event
  const pageViews = ev.views || ev.viewCount || ev.viewsCount || ev.visitCount || 0;
  // 2. Total registrations attempted / processed
  const totalRegistrationAttempts = evRegs.length;
  // 3. Orders initiated
  const ordersInitiated = evOrders.length;
  // 4. Payment transactions handled
  const paymentTransactionsHandled = evPayments.length;

  report.push({
    eventId: eventId,
    title: ev.title || ev.name || 'Untitled Event',
    hostClub: ev.clubName || ev.club || ev.organizer || ev.institute || 'Hubverse Platform / IEEE / VNR VJIET',
    status: ev.status || 'active',
    startDate: ev.startDate || ev.date || ev.eventDate || 'N/A',
    endDate: ev.endDate || 'N/A',
    venue: ev.location || ev.venue || 'N/A',
    mode: ev.mode || (ev.location && ev.location.toLowerCase().includes('online') ? 'Online' : 'Offline / In-Person'),
    capacity: ev.capacity || ev.maxParticipants || 'Unlimited',
    isPaid: isPaidEvent,
    pricingTiersSummary: pricingTiers,
    revenue: {
      isPaidEvent: isPaidEvent,
      totalGrossRevenue: totalRevenueCalculated,
      totalRefunded: totalRefundedAmount,
      totalNetRevenue: totalRevenueCalculated - totalRefundedAmount,
      currency: 'INR (₹)'
    },
    footfall: {
      totalRegisteredParticipants: successfulRegs,
      actualVerifiedCheckIns: attendedCount,
      foodTokensRedeemed: foodRedeemedCount,
      vehiclePassesRedeemed: vehiclePassUsedCount,
      exitsLogged: exitedCount,
      sampleAttendees: attendeeList.slice(0, 5)
    },
    traffic: {
      totalRegistrationRequestsHandled: totalRegistrationAttempts,
      ordersProcessed: ordersInitiated,
      paymentGatewayTransactions: paymentTransactionsHandled,
      totalLoggedPageViews: pageViews
    }
  });
}

// Sort report by total registrations / revenue descending
report.sort((a, b) => b.revenue.totalNetRevenue - a.revenue.totalNetRevenue || b.traffic.totalRegistrationRequestsHandled - a.traffic.totalRegistrationRequestsHandled);

console.log(JSON.stringify(report, null, 2));

// Summary Totals
const summary = {
  totalEventsCount: report.length,
  totalEventsInCollection: events.length,
  totalHistoricalEvents: report.length,
  totalPlatformGrossRevenue: report.reduce((acc, r) => acc + r.revenue.totalGrossRevenue, 0),
  totalPlatformNetRevenue: report.reduce((acc, r) => acc + r.revenue.totalNetRevenue, 0),
  totalPlatformRefunds: report.reduce((acc, r) => acc + r.revenue.totalRefunded, 0),
  totalConfirmedRegistrations: report.reduce((acc, r) => acc + r.footfall.totalRegisteredParticipants, 0),
  totalVerifiedFootfallCheckIns: report.reduce((acc, r) => acc + r.footfall.actualVerifiedCheckIns, 0),
  totalRegistrationTransactionsHandled: report.reduce((acc, r) => acc + r.traffic.totalRegistrationRequestsHandled, 0),
  totalPaymentTransactionsHandled: payments.length,
  totalOrdersProcessed: orders.length
};

console.log('\n================ PLATFORM AGGREGATE SUMMARY ================');
console.log(JSON.stringify(summary, null, 2));
