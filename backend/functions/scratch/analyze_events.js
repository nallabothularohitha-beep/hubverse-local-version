const fs = require('fs');
const path = require('path');
const auth = require('C:/Users/dheer/AppData/Roaming/npm/node_modules/firebase-tools/lib/auth');

function parseFirestoreValue(val) {
  if (!val) return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return parseInt(val.integerValue, 10);
  if ('doubleValue' in val) return parseFloat(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('mapValue' in val) {
    const res = {};
    const fields = val.mapValue.fields || {};
    for (const k in fields) {
      res[k] = parseFirestoreValue(fields[k]);
    }
    return res;
  }
  if ('arrayValue' in val) {
    const values = val.arrayValue.values || [];
    return values.map(parseFirestoreValue);
  }
  return val;
}

function parseFirestoreDoc(doc) {
  const id = doc.name.split('/').pop();
  const fields = doc.fields || {};
  const data = { _id: id, _createTime: doc.createTime, _updateTime: doc.updateTime };
  for (const k in fields) {
    data[k] = parseFirestoreValue(fields[k]);
  }
  return data;
}

async function fetchAllCollection(token, collectionId) {
  let docs = [];
  let pageToken = null;
  do {
    let url = `https://firestore.googleapis.com/v1/projects/hubverse-8d4e2/databases/(default)/documents/${collectionId}?pageSize=300`;
    if (pageToken) {
      url += `&pageToken=${encodeURIComponent(pageToken)}`;
    }
    const res = await fetch(url, {
      headers: { Authorization: 'Bearer ' + token }
    });
    const data = await res.json();
    if (data.documents) {
      docs = docs.concat(data.documents.map(parseFirestoreDoc));
    }
    pageToken = data.nextPageToken;
  } while (pageToken);
  return docs;
}

async function run() {
  const account = auth.getGlobalDefaultAccount();
  const tokenRes = await auth.getAccessToken(account.tokens.refresh_token, []);
  const token = tokenRes.access_token;

  console.log('Fetching events, registrations, orders, payments, audit_logs, refunds, users...');
  const [events, registrations, orders, payments, refunds, auditLogs, feedback] = await Promise.all([
    fetchAllCollection(token, 'events'),
    fetchAllCollection(token, 'registrations'),
    fetchAllCollection(token, 'orders'),
    fetchAllCollection(token, 'payments'),
    fetchAllCollection(token, 'refunds'),
    fetchAllCollection(token, 'audit_logs'),
    fetchAllCollection(token, 'event_feedback')
  ]);

  console.log(`Total Events: ${events.length}`);
  console.log(`Total Registrations: ${registrations.length}`);
  console.log(`Total Orders: ${orders.length}`);
  console.log(`Total Payments: ${payments.length}`);
  console.log(`Total Refunds: ${refunds.length}`);
  console.log(`Total Audit Logs: ${auditLogs.length}`);
  console.log(`Total Feedback: ${feedback.length}`);

  // Save raw data to scratch for inspection
  fs.writeFileSync(path.join(__dirname, 'events_dump.json'), JSON.stringify(events, null, 2));
  fs.writeFileSync(path.join(__dirname, 'registrations_dump.json'), JSON.stringify(registrations, null, 2));
  fs.writeFileSync(path.join(__dirname, 'orders_dump.json'), JSON.stringify(orders, null, 2));
  fs.writeFileSync(path.join(__dirname, 'payments_dump.json'), JSON.stringify(payments, null, 2));

  // Process and analyze each event
  const eventAnalysis = events.map(ev => {
    const evId = ev._id;
    const evRegs = registrations.filter(r => r.eventId === evId || r.event_id === evId);
    const evOrders = orders.filter(o => o.eventId === evId || o.event_id === evId);
    const evPayments = payments.filter(p => p.eventId === evId || p.event_id === evId || evRegs.some(r => r.paymentId === p._id || r.payment_id === p._id));
    const evRefunds = refunds.filter(rf => rf.eventId === evId || evRegs.some(r => r._id === rf.registrationId || r.paymentId === rf.paymentId));
    const evFeedback = feedback.filter(f => f.eventId === evId);

    // Footfall: checked in / attended / verified
    const checkedInRegs = evRegs.filter(r => 
      r.checkedIn === true || 
      r.attended === true || 
      r.status === 'checked_in' || 
      r.status === 'attended' || 
      r.checkInStatus === 'checked_in' ||
      r.checkInTime ||
      r.scanned === true ||
      r.entryVerified === true
    );

    // Revenue calculation
    let grossRevenue = 0;
    let netRevenue = 0;
    let refundedAmount = 0;

    // Price details
    const isPaid = ev.isPaid === true || ev.isFree === false || (typeof ev.price === 'number' && ev.price > 0) || (typeof ev.entryFee === 'number' && ev.entryFee > 0) || (ev.pricing && Object.keys(ev.pricing).length > 0);

    // Aggregate revenue from successful registrations
    evRegs.forEach(r => {
      const isSuccessful = r.status === 'confirmed' || r.status === 'success' || r.status === 'completed' || r.status === 'registered' || r.paid === true || r.paymentStatus === 'captured' || r.paymentStatus === 'success';
      const isRefunded = r.status === 'refunded' || r.refundStatus === 'processed' || r.refundStatus === 'refunded';
      
      const amount = Number(r.finalPrice || r.amount || r.basePrice || r.price || 0);
      if (isSuccessful) {
        if (isRefunded) {
          refundedAmount += amount;
        } else {
          grossRevenue += amount;
        }
      }
    });

    // Check payment collection records if available
    let directPaymentTotal = 0;
    evPayments.forEach(p => {
      if (p.status === 'captured' || p.status === 'success' || p.status === 'completed') {
        const amt = (p.amount ? Number(p.amount) : 0) > 1000 ? Number(p.amount) / 100 : Number(p.amount || 0); // razorpay paise vs rupees check
        directPaymentTotal += amt;
      }
    });

    // Traffic metrics (views, clicks, registrations attempted, impressions)
    const views = ev.views || ev.viewsCount || ev.viewCount || ev.traffic || ev.visitCount || ev.impressions || ev.pageViews || 0;
    const clicks = ev.clicks || ev.clickCount || 0;
    const totalRegAttempts = evRegs.length;

    return {
      id: evId,
      title: ev.title || ev.name || ev.eventName || 'Unnamed Event',
      clubName: ev.clubName || ev.club || ev.organizer || ev.instituteName || ev.hostName || 'Unknown Host',
      status: ev.status || (new Date(ev.endDate || ev.date || ev.eventDate) < new Date() ? 'completed' : 'active'),
      eventDate: ev.startDate || ev.date || ev.eventDate || ev.dateRange || 'N/A',
      endDate: ev.endDate || 'N/A',
      isPaid: isPaid,
      pricingDetails: ev.pricing || ev.price || ev.entryFee || (isPaid ? 'Paid' : 'Free'),
      totalRegistrations: evRegs.length,
      confirmedRegistrations: evRegs.filter(r => r.status === 'confirmed' || r.status === 'success' || r.status === 'completed' || r.paid === true).length,
      cancelledRegistrations: evRegs.filter(r => r.status === 'cancelled' || r.status === 'rejected' || r.status === 'refunded').length,
      footfall: {
        verifiedCheckIns: checkedInRegs.length,
        details: checkedInRegs.map(c => ({ name: c.name || c.userName, email: c.email || c.userEmail, time: c.checkInTime || c.scannedAt || 'yes' }))
      },
      revenue: {
        isPaidEvent: isPaid,
        grossRevenueRupees: grossRevenue,
        refundedRupees: refundedAmount,
        netRevenueRupees: grossRevenue - refundedAmount,
        directPaymentTotal: directPaymentTotal
      },
      traffic: {
        pageViews: views,
        clicks: clicks,
        totalRegistrationAttempts: totalRegAttempts,
        feedbackSubmitted: evFeedback.length
      },
      rawEvent: {
        capacity: ev.capacity || ev.maxParticipants || ev.maxRegistrations || 'Unlimited',
        location: ev.location || ev.venue || 'N/A',
        mode: ev.mode || ev.eventMode || 'N/A'
      }
    };
  });

  console.log('\n================ EVENT SUMMARY ANALYSIS ================');
  console.log(JSON.stringify(eventAnalysis, null, 2));

  fs.writeFileSync(path.join(__dirname, 'event_analysis_summary.json'), JSON.stringify(eventAnalysis, null, 2));
}

run().catch(console.error);
