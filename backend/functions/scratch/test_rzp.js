const Razorpay = require("razorpay");

async function main() {
  const key_id = "rzp_live_SnKtVKMptFKVlN";
  const key_secret = "GDi1CWvDoohKDELwOBRYBdz3";

  console.log(`Testing Razorpay credentials: ID=${key_id}, Secret=${key_secret.slice(0, 4)}...`);
  const rzp = new Razorpay({ key_id, key_secret });

  try {
    const pay = await rzp.payments.fetch("pay_Th7ZxoVm49teR5");
    console.log("✅ SUCCESS! Razorpay Authenticated payment details:", {
      id: pay.id,
      amount: pay.amount / 100,
      status: pay.status,
      amount_refunded: pay.amount_refunded / 100
    });
  } catch (err) {
    console.error("❌ RAZORPAY AUTH ERROR:", err);
  }
}

main().catch(console.error);
