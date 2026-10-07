import { functions } from "../config/firebase";
import { httpsCallable } from "firebase/functions";
import IdentityService from "./IdentityService";
import DataCipher from "../utils/DataCipher";

/**
 * PaymentService
 * Robust Razorpay integration with dynamic script loading and security.
 */
class PaymentService {
  constructor() {
    this.keyId = import.meta.env.VITE_RAZORPAY_KEY_ID;
  }

  /**
   * Dynamically loads the Razorpay script if not already present.
   */
  loadScript(src) {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  /**
   * Processes a full Razorpay transaction.
   */
  async processPayment({ eventTitle, userName, userEmail, userPhone, uid, eventId, formData, selectedMembershipId, platformGst }) {
    try {
      // 0. 🛡️ SECURITY AUDIT: Verify user status before moving money
      await IdentityService.verifyUserStatus(uid);

      // 1. Ensure SDK is loaded
      if (!window.Razorpay) {
        const res = await this.loadScript("https://checkout.razorpay.com/v1/checkout.js");
        if (!res) throw new Error("Could not load Razorpay SDK. Check your internet connection.");
      }

      console.log("💳 Creating Cloud Order...");
      const createOrder = httpsCallable(functions, 'createRazorpayOrder');

      // 🔐 ENCRYPT PII in formData before Cloud Dispatch
      const secureFormData = { ...formData };
      if (secureFormData.name) secureFormData.name = await DataCipher.encrypt(secureFormData.name);
      if (secureFormData.phone) secureFormData.phone = await DataCipher.encrypt(secureFormData.phone);
      if (secureFormData.email) secureFormData.email = await DataCipher.encrypt(secureFormData.email);

      const orderResponse = await createOrder({
        currency: "INR",
        receipt: `reg_${Date.now()}`,
        uid,
        eventId,
        formData: secureFormData,
        selectedMembershipId
      });

      const rawOrder = orderResponse.data || {};
      const orderId = rawOrder.orderId || rawOrder.order_id;
      const confirmedAmount = rawOrder.amount;
      const activeKeyId = rawOrder.keyId || this.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID;
      console.log(`✅ Order Created: ${orderId} for amount ₹${confirmedAmount / 100}`);

      return new Promise((resolve, reject) => {
        const options = {
          key: activeKeyId,
          amount: confirmedAmount,
          currency: "INR",
          name: "Hubverse",
          description: platformGst ? `${eventTitle} (Includes ${platformGst}% Platform GST)` : eventTitle,
          order_id: orderId,
          prefill: {},
          theme: {
            color: "#8B5A2B"
          },
          handler: async (response) => {
            resolve({ 
              success: true, 
              paymentId: response.razorpay_payment_id || response.payment_id || "",
              orderId: response.razorpay_order_id || response.order_id || orderId || "",
              signature: response.razorpay_signature || response.signature || ""
            });
          },
          modal: {
            ondismiss: () => {
              const err = new Error("Payment cancelled.");
              err.orderId = orderId;
              err.isCancelled = true;
              reject(err);
            }
          }
        };

        // 🛡️ ADVERSARIAL FIX: Sanitize Prefill Data
        // If name/email are encrypted (start with 'enc:'), don't pass them to Razorpay 
        // as it will trigger a 400 Bad Request in their security filters.
        const isEnc = (val) => typeof val === 'string' && (val.startsWith('enc:') || val.length > 100);

        if (userName && !isEnc(userName)) options.prefill.name = userName;
        if (userEmail && !isEnc(userEmail)) options.prefill.email = userEmail;
        if (userPhone && userPhone.trim() !== "" && !isEnc(userPhone)) {
          options.prefill.contact = userPhone;
        }
        
        console.log("🚀 Opening Razorpay Checkout...");
        const rzp = new window.Razorpay(options);
        
        rzp.on('payment.failed', (resp) => {
          console.error("❌ Razorpay Payment Failed:", resp.error);
          const err = new Error(`Payment Failed: ${resp.error.description}`);
          err.orderId = order_id;
          reject(err);
        });

        rzp.open();
      });
    } catch (error) {
      console.error("❌ Payment Error:", error);
      throw error;
    }
  }
}

export default new PaymentService();
