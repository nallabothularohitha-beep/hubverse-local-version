const admin = require('firebase-admin');
const serviceAccount = require('/Users/pavan/Downloads/Hubverse_Backend_FINAL/functions/hubverse-8d4e2-firebase-adminsdk-fbsvc-a5c6861c71.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}
const db = admin.firestore();

async function run() {
  const email = "prasanna.yeluri@gmail.com";
  const eventTitle = "IEEE Fundamentals of Switching & Routing";
  const name = "Prasanna Yeluri";
  const eventDate = "Monday, May 25, 2026";
  const eventLocation = "TBD";

  const mailRef = db.collection('mail').doc();
  const mailData = {
    to: email,
    message: {
      subject: `Registration Confirmed: ${eventTitle} 🎉`,
      html: `<div style="font-family:'Inter',sans-serif;max-width:600px;margin:0 auto;background:#fff;border-radius:24px;overflow:hidden;border:1px solid #f0f0f0;">
             <div style="background:#371908;padding:40px;text-align:center;"><h1 style="color:#fff;margin:0;font-size:24px;">Hubverse</h1></div>
             <div style="padding:40px;color:#1a1a1a;line-height:1.6;">
               <h2 style="color:#3F2E29;margin-top:0;">You're In, ${name}! 🎟️</h2>
               <p>Your registration for <strong>${eventTitle}</strong> is confirmed.</p>
               <div style="margin-top:24px;background:#F8F9FA;border-radius:12px;padding:20px;">
                 <p style="margin:6px 0;">📅 <b>Date:</b> ${eventDate}</p>
                 <p style="margin:6px 0;">📍 <b>Venue:</b> ${eventLocation}</p>
               </div>
               <a href="https://hubverse.in/my-events" style="display:inline-block;padding:14px 28px;background:#8B5A2B;color:white;text-decoration:none;border-radius:12px;font-weight:bold;margin-top:24px;">View My Ticket</a>
             </div>
           </div>`
    }
  };

  await mailRef.set(mailData);
  console.log(`Successfully queued resent confirmation email for ${email} with ID: ${mailRef.id}`);
}

run();
