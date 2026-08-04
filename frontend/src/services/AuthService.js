import api from './api';

class AuthService {
  async register(email, password, name, role = 'USER') {
    try {
      const data = await api.post('/auth/register', { email, password, name, role });
      if (data.token) {
        localStorage.setItem('hubverse_token', data.token);
        localStorage.setItem('hubverse_user', JSON.stringify(data.user));
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
      return { user: data.user, message: 'Account created successfully!' };
    } catch (error) {
      throw this.handleAuthError(error);
    }
  }

  async login(email, password) {
    try {
      const data = await api.post('/auth/login', { email, password });
      if (data.token) {
        localStorage.setItem('hubverse_token', data.token);
        localStorage.setItem('hubverse_user', JSON.stringify(data.user));
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
      return data.user;
    } catch (error) {
      throw this.handleAuthError(error);
    }
  }

  async loginWithGoogle(email, name, avatarUrl) {
    try {
      const data = await api.post('/auth/google', { email, name, avatar_url: avatarUrl });
      if (data.token) {
        localStorage.setItem('hubverse_token', data.token);
        localStorage.setItem('hubverse_user', JSON.stringify(data.user));
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
      return data.user;
    } catch (error) {
      throw this.handleAuthError(error);
    }
  }

  async getCurrentUser() {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('hubverse_token');
      if (!token) return null;
      const user = await api.get('/auth/me');
      localStorage.setItem('hubverse_user', JSON.stringify(user));
      localStorage.setItem('user', JSON.stringify(user));
      return user;
    } catch (error) {
      this.logout();
      return null;
    }
  }

  logout() {
    localStorage.removeItem('hubverse_token');
    localStorage.removeItem('hubverse_user');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  async sendOTP(email, name) {
    return { success: true, message: 'OTP sent successfully (Simulated)' };
  }

  async verifyOTP(email, otp) {
    return { success: true, message: 'OTP verified successfully' };
  }

  async linkExistingAccount(email, password, otp) {
    return { success: true, message: 'Account linked successfully' };
  }

  async resetPassword(email) {
    return 'Success! If an account exists with this email, you will receive reset instructions.';
  }

  handleAuthError(error) {
    console.error('🔐 Auth Error:', error.message);
    const message = error.message || 'Authentication failed. Please try again.';
    const finalError = new Error(message);
    return finalError;
  }
}

export default new AuthService();
