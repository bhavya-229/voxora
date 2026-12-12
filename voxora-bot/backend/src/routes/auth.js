const express = require('express');
const { 
  register, 
  login, 
  verifyOTP, 
  logout, 
  getMe, 
  updateProfile, 
  changePassword, 
  getPricing, 
  updatePricing,
  createOrder,
  verifyPayment,
  sendRegistrationOTP,

  createPublicOrder,
  verifyPublicPayment,
  forgotPassword,
  verifyReset2FA,
  resetPassword
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/register', register);
router.post('/send-otp', sendRegistrationOTP);
router.post('/login', login);
router.post('/verify-otp', verifyOTP);
router.post('/forgot-password', forgotPassword);
router.post('/forgot-password-verify-2fa', verifyReset2FA);
router.post('/reset-password', resetPassword);
router.post('/logout', logout);


// 🔍 Snatch profile values (Guarded via session decoding)
router.get('/me', protect, getMe);

// 💾 Save / Update profile details (Guarded via session decoding)
router.put('/profile', protect, updateProfile);

// 🔒 Change user password (Guarded via session decoding)
router.put('/change-password', protect, changePassword);

// 💰 Pricing config
router.get('/pricing', getPricing);
router.put('/pricing', protect, updatePricing);

// 💳 Razorpay Payments
router.post('/create-order', protect, createOrder);
router.post('/verify-payment', protect, verifyPayment);
router.post('/public/create-order', createPublicOrder);
router.post('/public/verify-payment', verifyPublicPayment);
router.post('/custom-pack-request', protect, require('../controllers/authController').requestCustomPack);

// 🌐 Public "Custom Plan" quote request from the landing page (no login required)
router.post('/public-custom-quote', require('../controllers/authController').requestPublicCustomQuote);

module.exports = router;

