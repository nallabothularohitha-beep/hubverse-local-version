import IdentityService from "./IdentityService";
import api from "./api";

class PaymentService {
  constructor() {
    this.keyId = import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_mock';
  }

  loadScript(src) {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async processPayment({ eventTitle, userName, userEmail, userPhone, uid, eventId, formData }) {
    try {
      await IdentityService.verifyUserStatus(uid);

      // Free events bypass Razorpay
      const paymentId = 'pay_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
      return {
        success: true,
        paymentId,
        orderId: 'order_' + Date.now(),
        signature: 'sig_mock'
      };
    } catch (error) {
      console.error("❌ Payment Error:", error);
      throw error;
    }
  }
}

export default new PaymentService();
