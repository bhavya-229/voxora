/**
 * @file Auth.jsx
 * @description Authentication management panel. Handles user login, signup, JWT token validation, 
 * session storage keys, and business details onboarding forms.
 */
import React, { useState } from 'react';
import API from '../utils/apiClient';
import { useNavigate } from 'react-router-dom';
import {
  Bot, Mail, Lock, User, ArrowRight, ArrowLeft, Activity, AlertCircle,
  Briefcase, Phone, Building2, FileText, Globe, MapPin, CheckSquare, ShieldCheck,
  CreditCard
} from 'lucide-react';
import SmoothInput from '../components/SmoothInput';
import { useFlowStore } from '../store/useFlowStore';
import { parsePhoneNumberFromString, getCountryCallingCode, getExampleNumber } from 'libphonenumber-js';
import metadata from 'libphonenumber-js/mobile/examples';

export default function Auth() {
  const navigate = useNavigate();
  const darkMode = useFlowStore((s) => s.darkMode);
  const [isLogin, setIsLogin] = useState(true);
  const [loginRole, setLoginRole] = useState('user'); // 'user' | 'admin'
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // ⚡ Password Reset States
  const [isForgotPasswordMode, setIsForgotPasswordMode] = useState(false);
  const [forgotPasswordStep, setForgotPasswordStep] = useState(1); // 1 = Enter Email, 2 = Enter Authenticator Code, 3 = Enter New Password
  const [forgotPasswordToken, setForgotPasswordToken] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // ⚡ 2FA State
  const [showOTP, setShowOTP] = useState(false);
  const [otp, setOtp] = useState('');
  const [showPlanSelection, setShowPlanSelection] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // ⚡ Plan/Payment onboarding state
  const [selectedPlan, setSelectedPlan] = useState('trial'); // 'trial' | 'lite' | 'developer'
  const [selectedCycle, setSelectedCycle] = useState('monthly'); // 'monthly' | 'yearly'
  const [pendingUser, setPendingUser] = useState(null); // { email, firstName, planType, billingCycle, isSubscribed }

  // ⚡ Email OTP verification State
  const [emailOtp, setEmailOtp] = useState('');
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isRegistrationSuccess, setIsRegistrationSuccess] = useState(false);
  const [verificationSuccess, setVerificationSuccess] = useState(false);
  const [verificationError, setVerificationError] = useState('');

  const [formData, setFormData] = useState({
    email: '', password: '', first_name: '', last_name: '',
    business_name: '', mobile_number: '', category: '',
    customCategory: '',
    gst_number: '', website_url: '', country: 'India', agree_terms: false
  });

  const [validationErrors, setValidationErrors] = useState({});

  const countryData = [
    { name: "Afghanistan", code: "+93", digits: 9 },
    { name: "Albania", code: "+355", digits: 9 },
    { name: "Algeria", code: "+213", digits: 9 },
    { name: "Andorra", code: "+376", digits: 6 },
    { name: "Angola", code: "+244", digits: 9 },
    { name: "Argentina", code: "+54", digits: 10 },
    { name: "Armenia", code: "+374", digits: 8 },
    { name: "Australia", code: "+61", digits: 9 },
    { name: "Austria", code: "+43", digits: 10 },
    { name: "Azerbaijan", code: "+994", digits: 9 },
    { name: "Bahamas", code: "+1-242", digits: 7 },
    { name: "Bahrain", code: "+973", digits: 8 },
    { name: "Bangladesh", code: "+880", digits: 10 },
    { name: "Belarus", code: "+375", digits: 9 },
    { name: "Belgium", code: "+32", digits: 9 },
    { name: "Belize", code: "+501", digits: 7 },
    { name: "Benin", code: "+229", digits: 8 },
    { name: "Bhutan", code: "+975", digits: 8 },
    { name: "Bolivia", code: "+591", digits: 8 },
    { name: "Bosnia and Herzegovina", code: "+387", digits: 8 },
    { name: "Botswana", code: "+267", digits: 8 },
    { name: "Brazil", code: "+55", digits: 11 },
    { name: "Brunei", code: "+673", digits: 7 },
    { name: "Bulgaria", code: "+359", digits: 9 },
    { name: "Burkina Faso", code: "+226", digits: 8 },
    { name: "Burundi", code: "+257", digits: 8 },
    { name: "Cambodia", code: "+855", digits: 9 },
    { name: "Cameroon", code: "+237", digits: 9 },
    { name: "Canada", code: "+1", digits: 10 },
    { name: "Cape Verde", code: "+238", digits: 7 },
    { name: "Central African Republic", code: "+236", digits: 8 },
    { name: "Chad", code: "+235", digits: 8 },
    { name: "Chile", code: "+56", digits: 9 },
    { name: "China", code: "+86", digits: 11 },
    { name: "Colombia", code: "+57", digits: 10 },
    { name: "Comoros", code: "+269", digits: 7 },
    { name: "Congo", code: "+242", digits: 9 },
    { name: "Costa Rica", code: "+506", digits: 8 },
    { name: "Croatia", code: "+385", digits: 9 },
    { name: "Cuba", code: "+53", digits: 8 },
    { name: "Cyprus", code: "+357", digits: 8 },
    { name: "Czech Republic", code: "+420", digits: 9 },
    { name: "Denmark", code: "+45", digits: 8 },
    { name: "Djibouti", code: "+253", digits: 8 },
    { name: "Dominica", code: "+1-767", digits: 7 },
    { name: "Dominican Republic", code: "+1-809", digits: 7 },
    { name: "Ecuador", code: "+593", digits: 9 },
    { name: "Egypt", code: "+20", digits: 10 },
    { name: "El Salvador", code: "+503", digits: 8 },
    { name: "Equatorial Guinea", code: "+240", digits: 9 },
    { name: "Eritrea", code: "+291", digits: 7 },
    { name: "Estonia", code: "+372", digits: 8 },
    { name: "Eswatini", code: "+268", digits: 8 },
    { name: "Ethiopia", code: "+251", digits: 9 },
    { name: "Fiji", code: "+679", digits: 7 },
    { name: "Finland", code: "+358", digits: 9 },
    { name: "France", code: "+33", digits: 9 },
    { name: "Gabon", code: "+241", digits: 7 },
    { name: "Gambia", code: "+220", digits: 7 },
    { name: "Georgia", code: "+995", digits: 9 },
    { name: "Germany", code: "+49", digits: 11 },
    { name: "Ghana", code: "+233", digits: 9 },
    { name: "Greece", code: "+30", digits: 10 },
    { name: "Grenada", code: "+1-473", digits: 7 },
    { name: "Guatemala", code: "+502", digits: 8 },
    { name: "Guinea", code: "+224", digits: 9 },
    { name: "Guyana", code: "+592", digits: 7 },
    { name: "Haiti", code: "+509", digits: 8 },
    { name: "Honduras", code: "+504", digits: 8 },
    { name: "Hungary", code: "+36", digits: 9 },
    { name: "Iceland", code: "+354", digits: 7 },
    { name: "India", code: "+91", digits: 10 },
    { name: "Indonesia", code: "+62", digits: 10 },
    { name: "Iran", code: "+98", digits: 10 },
    { name: "Iraq", code: "+964", digits: 10 },
    { name: "Ireland", code: "+353", digits: 9 },
    { name: "Israel", code: "+972", digits: 9 },
    { name: "Italy", code: "+39", digits: 10 },
    { name: "Jamaica", code: "+1-876", digits: 7 },
    { name: "Japan", code: "+81", digits: 10 },
    { name: "Jordan", code: "+962", digits: 9 },
    { name: "Kazakhstan", code: "+7", digits: 10 },
    { name: "Kenya", code: "+254", digits: 9 },
    { name: "Kiribati", code: "+686", digits: 8 },
    { name: "Kuwait", code: "+965", digits: 8 },
    { name: "Kyrgyzstan", code: "+996", digits: 9 },
    { name: "Laos", code: "+856", digits: 9 },
    { name: "Latvia", code: "+371", digits: 8 },
    { name: "Lebanon", code: "+961", digits: 8 },
    { name: "Lesotho", code: "+266", digits: 8 },
    { name: "Liberia", code: "+231", digits: 7 },
    { name: "Libya", code: "+218", digits: 9 },
    { name: "Liechtenstein", code: "+423", digits: 7 },
    { name: "Lithuania", code: "+370", digits: 8 },
    { name: "Luxembourg", code: "+352", digits: 9 },
    { name: "Madagascar", code: "+261", digits: 9 },
    { name: "Malawi", code: "+265", digits: 9 },
    { name: "Malaysia", code: "+60", digits: 9 },
    { name: "Maldives", code: "+960", digits: 7 },
    { name: "Mali", code: "+223", digits: 8 },
    { name: "Malta", code: "+356", digits: 8 },
    { name: "Mauritania", code: "+222", digits: 8 },
    { name: "Mauritius", code: "+230", digits: 7 },
    { name: "Mexico", code: "+52", digits: 10 },
    { name: "Moldova", code: "+373", digits: 8 },
    { name: "Monaco", code: "+377", digits: 8 },
    { name: "Mongolia", code: "+976", digits: 8 },
    { name: "Montenegro", code: "+382", digits: 8 },
    { name: "Morocco", code: "+212", digits: 9 },
    { name: "Mozambique", code: "+258", digits: 9 },
    { name: "Myanmar", code: "+95", digits: 9 },
    { name: "Namibia", code: "+264", digits: 9 },
    { name: "Nepal", code: "+977", digits: 10 },
    { name: "Netherlands", code: "+31", digits: 9 },
    { name: "New Zealand", code: "+64", digits: 9 },
    { name: "Nicaragua", code: "+505", digits: 8 },
    { name: "Niger", code: "+227", digits: 8 },
    { name: "Nigeria", code: "+234", digits: 10 },
    { name: "North Korea", code: "+850", digits: 10 },
    { name: "North Macedonia", code: "+389", digits: 8 },
    { name: "Norway", code: "+47", digits: 8 },
    { name: "Oman", code: "+968", digits: 8 },
    { name: "Pakistan", code: "+92", digits: 10 },
    { name: "Panama", code: "+507", digits: 8 },
    { name: "Papua New Guinea", code: "+675", digits: 8 },
    { name: "Paraguay", code: "+595", digits: 9 },
    { name: "Peru", code: "+51", digits: 9 },
    { name: "Philippines", code: "+63", digits: 10 },
    { name: "Poland", code: "+48", digits: 9 },
    { name: "Portugal", code: "+351", digits: 9 },
    { name: "Qatar", code: "+974", digits: 8 },
    { name: "Romania", code: "+40", digits: 9 },
    { name: "Russia", code: "+7", digits: 10 },
    { name: "Rwanda", code: "+250", digits: 9 },
    { name: "Samoa", code: "+685", digits: 7 },
    { name: "Saudi Arabia", code: "+966", digits: 9 },
    { name: "Senegal", code: "+221", digits: 9 },
    { name: "Serbia", code: "+381", digits: 9 },
    { name: "Seychelles", code: "+248", digits: 7 },
    { name: "Sierra Leone", code: "+232", digits: 8 },
    { name: "Singapore", code: "+65", digits: 8 },
    { name: "Slovakia", code: "+421", digits: 9 },
    { name: "Slovenia", code: "+386", digits: 8 },
    { name: "Solomon Islands", code: "+677", digits: 7 },
    { name: "Somalia", code: "+252", digits: 9 },
    { name: "South Africa", code: "+27", digits: 9 },
    { name: "South Korea", code: "+82", digits: 10 },
    { name: "South Sudan", code: "+211", digits: 9 },
    { name: "Spain", code: "+34", digits: 9 },
    { name: "Sri Lanka", code: "+94", digits: 9 },
    { name: "Sudan", code: "+249", digits: 9 },
    { name: "Suriname", code: "+597", digits: 7 },
    { name: "Sweden", code: "+46", digits: 9 },
    { name: "Switzerland", code: "+41", digits: 9 },
    { name: "Syria", code: "+963", digits: 9 },
    { name: "Taiwan", code: "+886", digits: 9 },
    { name: "Tajikistan", code: "+992", digits: 9 },
    { name: "Tanzania", code: "+255", digits: 9 },
    { name: "Thailand", code: "+66", digits: 9 },
    { name: "Togo", code: "+228" , digits: 8 },
    { name: "Tonga", code: "+676", digits: 7 },
    { name: "Tunisia", code: "+216", digits: 8 },
    { name: "Turkey", code: "+90", digits: 10 },
    { name: "Turkmenistan", code: "+993", digits: 8 },
    { name: "Tuvalu", code: "+688", digits: 5 },
    { name: "Uganda", code: "+256", digits: 9 },
    { name: "Ukraine", code: "+380", digits: 9 },
    { name: "United Arab Emirates", code: "+971", digits: 9 },
    { name: "United Kingdom", code: "+44", digits: 10 },
    { name: "United States", code: "+1", digits: 10 },
    { name: "Uruguay", code: "+598", digits: 8 },
    { name: "Uzbekistan", code: "+998", digits: 9 },
    { name: "Vanuatu", code: "+678", digits: 7 },
    { name: "Venezuela", code: "+58", digits: 10 },
    { name: "Vietnam", code: "+84", digits: 9 },
    { name: "Yemen", code: "+967", digits: 9 },
    { name: "Zambia", code: "+260", digits: 9 },
    { name: "Zimbabwe", code: "+263", digits: 9 }
  ];

  // We can get ISO code (e.g. "IN", "SG", "US") by searching metadata
  const getCountryISO = (countryName) => {
    // Map full names to ISO 3166-1 alpha-2 codes if they differ
    if (countryName === "United States" || countryName === "USA") return "US";
    if (countryName === "United Kingdom" || countryName === "UK") return "GB";
    const matched = countryData.find(c => c.name === countryName);
    if (matched) {
      // Find code using common rules or fallback
      // Simple lookup or we can generate it:
      // Let's use a quick inline map helper for primary countries, or search
    }
    // We already have countryData mapped so we can map ISO directly:
    const isoMap = {
      "India": "IN", "United States": "US", "Singapore": "SG", "Iceland": "IS", "United Kingdom": "GB",
      "Canada": "CA", "Australia": "AU", "Germany": "DE", "France": "FR", "United Arab Emirates": "AE"
    };
    return isoMap[countryName] || "IN";
  };

  const getCountryCode = (countryName) => {
    try {
      const iso = getCountryISO(countryName);
      return `+${getCountryCallingCode(iso)} `;
    } catch (e) {
      return "+91 ";
    }
  };

  const validateField = (name, value, currentCountry = formData.country) => {
    let err = '';
    if (name === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (value && !emailRegex.test(value)) {
        err = 'Please enter a valid email.';
      }
    } else if (name === 'password' && !isLogin) {
      if (value && (value.length < 8 || !/[A-Z]/.test(value) || !/[0-9]/.test(value))) {
        err = 'Password must be min 8 chars, have 1 uppercase & 1 number.';
      }
    } else if (name === 'mobile_number') {
      if (value) {
        const iso = getCountryISO(currentCountry);
        const phoneNumber = parsePhoneNumberFromString(value, iso);
        const isValid = phoneNumber && phoneNumber.isValid();
        if (!isValid) {
          // Get dynamic length of example number for error messaging help
          let exampleLength = 10;
          try {
            const example = getExampleNumber(iso, metadata);
            if (example) exampleLength = example.nationalNumber.length;
          } catch(e) {}
          err = `Invalid mobile number for ${currentCountry}. Example length is ${exampleLength} digits.`;
        } else if (currentCountry === 'India' && !/^[6-9]/.test(value)) {
          err = 'Indian mobile number must start with 6, 7, 8 or 9.';
        }
      }
    } else if (name === 'website_url') {
      // Validate domain-only or full URL
      const urlRegex = /^(https?:\/\/)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/\S*)?$/;
      if (value && !urlRegex.test(value)) {
        err = 'Please enter a valid URL (e.g. google.com or company.co.in).';
      }
    }
    setValidationErrors(prev => ({ ...prev, [name]: err }));
  };

  const handleBlur = (e) => {
    validateField(e.target.name, e.target.value);
  };

  React.useEffect(() => {
    if (localStorage.getItem('livepos_token')) {
      navigate('/dashboard', { replace: true });
    }
  }, [navigate]);

  React.useEffect(() => {
    if (localStorage.getItem("session_expired_idle") === "true") {
      showToast('Your session has expired due to inactivity. Please log in again.', 'error');
      localStorage.removeItem("session_expired_idle");
    }
  }, []);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const verified = params.get('verified');
    const reason = params.get('reason');
    const sessionExpired = params.get('session_expired');
    const type = params.get('type');
    const plan = params.get('plan');
    const cycle = params.get('cycle');

    if (type === 'paid') {
      setIsLogin(false); // register new user by default for paid plans
      if (plan === 'lite' || plan === 'developer' || plan === 'dev') {
        setSelectedPlan(plan === 'dev' ? 'developer' : plan);
      } else {
        setSelectedPlan('lite');
      }
      if (cycle === 'yearly') {
        setSelectedCycle('yearly');
      } else {
        setSelectedCycle('monthly');
      }
    } else if (type === 'trial') {
      setSelectedPlan('trial');
      setSelectedCycle('monthly');
    }
    
    if (verified === 'true') {
      setVerificationSuccess(true);
      showToast('Email verified successfully! Awaiting super admin approval.', 'success');
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (verified === 'false') {
      setVerificationError(reason === 'invalid_or_expired' ? 'Email verification link is invalid or has expired.' : 'Email verification failed.');
      showToast(reason || 'Email verification failed or link expired.', 'error');
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (sessionExpired === 'dual_login') {
      setError('Your session has expired because a login was detected on another system or browser tab.');
      showToast('Session expired. New login detected elsewhere.', 'error');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const handleSendEmailOTP = async () => {
    if (!formData.email || validationErrors.email) {
      setError('Please enter a valid email first.');
      showToast('Enter a valid email first.', 'error');
      return;
    }
    setIsSendingOtp(true);
    setError('');
    const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
    try {
      const res = await fetch(`${protocol}://${import.meta.env.VITE_API_BASE_URL}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: formData.email })
      });
      const data = await res.json();
      if (res.ok) {
        setIsOtpSent(true);
        showToast('Email verification OTP code has been sent!', 'success');
      } else {
        setError(data.error || 'Failed to send verification OTP.');
        showToast(data.error || 'Failed to send OTP.', 'error');
      }
    } catch (err) {
      setError('Server connection failed while sending OTP.');
      showToast('Server connection failed.', 'error');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast(prev => ({ ...prev, show: false }));
    }, 4000);
  };

  const handleChange = (e) => {
    let value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    const name = e.target.name;

    if (name === 'mobile_number') {
      // Filter out non-numbers
      value = value.replace(/[^0-9]/g, '');
      // Restrict input length dynamically using libphonenumber example numbers
      let expectedDigits = 15; // standard international limit
      try {
        const iso = getCountryISO(formData.country);
        const example = getExampleNumber(iso, metadata);
        if (example) expectedDigits = example.nationalNumber.length;
      } catch (e) {}
      if (value.length > expectedDigits) {
        value = value.slice(0, expectedDigits);
      }
      // If country is India, do not let first character be 1 to 5
      if (formData.country === 'India' && value.length > 0 && /^[1-5]/.test(value)) {
        value = '';
      }
    }

    setFormData(prev => {
      const updated = { ...prev, [name]: value };
      
      // Perform validation instantly in real-time
      validateField(name, value, updated.country);
      
      return updated;
    });

    setError(''); 
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePayment = async () => {
    setIsLoading(true);
    setError('');
    
    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error("Failed to load Razorpay SDK. Please check your internet connection.");
      }

      // Determine amount to pay
      let amount = 0;
      const planName = pendingUser.planType?.toLowerCase();
      const cycle = pendingUser.billingCycle?.toLowerCase();
      
      if (planName === 'lite') {
        amount = cycle === 'yearly' ? 5999 : 599;
      } else if (planName === 'developer' || planName === 'dev') {
        amount = cycle === 'yearly' ? 12999 : 1299;
      }

      const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
      // Create Razorpay Order using public endpoint
      const orderRes = await fetch(`${protocol}://${import.meta.env.VITE_API_BASE_URL}/api/auth/public/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, currency: 'INR' })
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.success) {
        throw new Error(orderData.error || "Failed to create payment order.");
      }

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY || "rzp_live_T5ScZTmMZAxtFl",
        amount: orderData.order.amount,
        currency: orderData.order.currency,
        name: "Voxora",
        description: `${pendingUser.planType.toUpperCase()} Plan - ${pendingUser.billingCycle}`,
        order_id: orderData.order.id,
        handler: async (response) => {
          setIsLoading(true);
          try {
            // Verify payment signature using public endpoint
            const verifyRes = await fetch(`${protocol}://${import.meta.env.VITE_API_BASE_URL}/api/auth/public/verify-payment`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: pendingUser.email,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                plan_type: pendingUser.planType,
                billing_cycle: pendingUser.billingCycle
              })
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              setPendingUser(prev => ({ ...prev, isSubscribed: true }));
              showToast("Payment verified successfully! Your account status is updated.", "success");
            } else {
              setError(verifyData.error || "Payment verification failed. Please contact support.");
              showToast(verifyData.error || "Verification failed.", "error");
            }
          } catch (err) {
            console.error("Payment verification error:", err);
            setError("Server connection lost during verification.");
            showToast("Server connection error.", "error");
          } finally {
            setIsLoading(false);
          }
        },
        prefill: {
          name: `${pendingUser.firstName} ${pendingUser.lastName || ''}`,
          email: pendingUser.email,
          contact: pendingUser.mobileNumber || ''
        },
        theme: {
          color: "#714B67"
        },
        modal: {
          ondismiss: () => {
            setIsLoading(false);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error("Razorpay workflow error:", err);
      setError(err.message || "Failed to initialize payment.");
      showToast(err.message || "Payment initialization failed.", "error");
      setIsLoading(false);
    }
  };

  // ── STEP 1: INITIAL LOGIN OR REGISTER ──
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';

    // Trim the payload so login doesn't send unnecessary blank strings
    let payload = {};
    if (isLogin) {
      payload = { email: formData.email, password: formData.password, role: loginRole };
    } else {
      const { customCategory, ...rest } = formData;
      payload = {
        ...rest,
        category: formData.category === 'Other' ? formData.customCategory : formData.category,
        plan_type: selectedPlan,
        billing_cycle: selectedCycle
      };
    }

    const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
    try {
      const res = await fetch(`${protocol}://${import.meta.env.VITE_API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.ok) {
        if (data.require2FA) {
          setSetupRequired(!!data.setupRequired);
          if (data.setupRequired) {
            setQrCodeUrl(data.qrCodeUrl || '');
            setTotpSecret(data.secret || '');
            showToast('Authenticator QR Code generated!', 'success');
          } else {
            showToast('Two-Factor Authentication required.', 'info');
          }
          setShowOTP(true);
        } else if (data.token) {
          localStorage.setItem('livepos_token', data.token);
          if (!isLogin) {
            setShowPlanSelection(true);
          } else {
            navigate('/dashboard', { replace: true });
          }
          showToast('Login successful!', 'success');
          navigate('/dashboard', { replace: true });
        } else if (!isLogin) {
          setIsRegistrationSuccess(true);
          setPendingUser({
            email: formData.email,
            firstName: formData.first_name,
            lastName: formData.last_name,
            planType: selectedPlan,
            billingCycle: selectedCycle,
            isSubscribed: false,
            mobileNumber: formData.mobile_number
          });
          showToast('Registration query sent successfully! Check your inbox to verify your email.', 'success');
        }
      } else {
        if (res.status === 403 && data.pending && data.user) {
          setPendingUser(data.user);
          setError(data.error || 'Your account activation is pending.');
          showToast(data.error || 'Onboarding completion required.', 'info');
        } else {
          // Capture backend error string properly (handling both 'error' and 'message' keys)
          setError(data.error || data.message || 'Authentication failed. Please try again.');
          showToast(data.error || data.message || 'Authentication failed.', 'error');
        }
      }
    } catch (err) {
      setError('Cannot connect to server. Please check your backend connection.');
      showToast('Cannot connect to server.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // ── STEP 2: VERIFY OTP (Handles BOTH Login & Registration completion) ──
  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
    try {
      const res = await fetch(`${protocol}://${import.meta.env.VITE_API_BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: formData.email, otp, secret: totpSecret })
      });

      const data = await res.json();

      if (res.ok && data.token) {
        // Save token immediately to memory lock
        localStorage.setItem('livepos_token', data.token);
        showToast('Verification successful!', 'success');
        
        // Clear forms out of state memory
        setFormData({
          email: '', password: '', first_name: '', last_name: '',
          business_name: '', mobile_number: '', category: '',
          gst_number: '', website_url: '', country: 'India', agree_terms: false
        });
        setOtp('');
        setTotpSecret('');
        setQrCodeUrl('');
        setSetupRequired(false);
        setShowOTP(false);

        // Redirect safely into the admin dashboard layout or plan selector!
        if (!isLogin) {
          setShowPlanSelection(true);
        } else {
          navigate('/dashboard', { replace: true });
        }
      } else {
        setError(data.error || data.message || 'Invalid verification code. Please try again.');
        showToast(data.error || data.message || 'Invalid code.', 'error');
      }
    } catch (err) {
      setError('Server verification connection failed.');
      showToast('Server connection failed.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPasswordStep1 = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const targetEmail = formData.email || resetEmail;
    if (!targetEmail) {
      setError('Please enter your corporate email address.');
      showToast('Email is required.', 'error');
      setIsLoading(false);
      return;
    }

    const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
    try {
      const res = await fetch(`${protocol}://${import.meta.env.VITE_API_BASE_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail })
      });

      const data = await res.json();
      if (res.ok) {
        setResetEmail(targetEmail);
        showToast(data.message || 'User verified. Please enter Authenticator code.', 'success');
        setForgotPasswordStep(2);
      } else {
        setError(data.error || 'Failed to verify email.');
        showToast(data.error || 'Failed to verify email.', 'error');
      }
    } catch (err) {
      setError('Cannot connect to server. Please check your backend connection.');
      showToast('Cannot connect to server.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPasswordStep2 = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    if (!otp) {
      setError('Please enter the Authenticator code.');
      showToast('Authenticator code is required.', 'error');
      setIsLoading(false);
      return;
    }

    const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
    try {
      const res = await fetch(`${protocol}://${import.meta.env.VITE_API_BASE_URL}/api/auth/forgot-password-verify-2fa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail, code: otp })
      });

      const data = await res.json();
      if (res.ok && data.token) {
        setForgotPasswordToken(data.token);
        setOtp('');
        showToast('Authenticator code verified!', 'success');
        setForgotPasswordStep(3);
      } else {
        setError(data.error || 'Invalid Authenticator code.');
        showToast(data.error || 'Invalid Authenticator code.', 'error');
      }
    } catch (err) {
      setError('Cannot connect to server. Please check your backend connection.');
      showToast('Cannot connect to server.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPasswordStep3 = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      setError('Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.');
      showToast('Password validation failed.', 'error');
      setIsLoading(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      showToast('Passwords do not match.', 'error');
      setIsLoading(false);
      return;
    }

    const protocol = window.location.protocol.startsWith('https') ? 'https' : 'http';
    try {
      const res = await fetch(`${protocol}://${import.meta.env.VITE_API_BASE_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: resetEmail,
          token: forgotPasswordToken,
          newPassword: newPassword
        })
      });

      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Password reset successful! Please log in.', 'success');
        setIsForgotPasswordMode(false);
        setForgotPasswordStep(1);
        setForgotPasswordToken('');
        setResetEmail('');
        setNewPassword('');
        setConfirmPassword('');
        setIsLogin(true);
      } else {
        setError(data.error || 'Failed to reset password.');
        showToast(data.error || 'Failed to reset password.', 'error');
      }
    } catch (err) {
      setError('Cannot connect to server. Please check your backend connection.');
      showToast('Cannot connect to server.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelForgotPassword = () => {
    setIsForgotPasswordMode(false);
    setForgotPasswordStep(1);
    setForgotPasswordToken('');
    setResetEmail('');
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#FFF5F8] dark:bg-[#090d16] flex">
      <style>{`
        @keyframes heartbeat {
          0%, 100% { transform: scale(1); }
          25% { transform: scale(1.15); }
          40% { transform: scale(1); }
          55% { transform: scale(1.15); }
        }
        .animate-heartbeat {
          animation: heartbeat 1.8s infinite ease-in-out;
        }
        .animate-heartbeat-box:hover {
          transform: translateY(-1px);
          box-shadow: 0 10px 20px -10px #714B67;
        }
        /* Reduce weight and increase font sizes */
        label {
          font-weight: 500 !important;
          font-size: 14px !important;
          letter-spacing: 0.04em !important;
        }
        input:not(.otp-input), select {
          font-weight: 400 !important;
          font-size: 17px !important;
          letter-spacing: 0.025em !important;
        }
        span, p {
          font-weight: 400 !important;
          letter-spacing: 0.015em !important;
        }
        h2 {
          font-weight: 700 !important;
          letter-spacing: -0.01em !important;
        }
        .otp-input {
          letter-spacing: 1em !important;
          font-weight: 900 !important;
          font-size: 24px !important;
        }
      `}</style>
      
      {/* ── LEFT SIDE (Branding) ── */}
      <div className="hidden lg:flex flex-1 flex-col justify-between bg-white dark:bg-[#090d16] border-r border-slate-200 dark:border-slate-800 p-12 relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#714B67]/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-10 -right-10 w-72 h-72 bg-[#DA70D6]/10 rounded-full blur-2xl"></div>
 
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-16 cursor-pointer" onClick={() => navigate('/')}>
            <img src="/voxora_darkLogo.png" alt="Voxora" className="h-8 object-contain" />
          </div>
          
          <h1 className="text-5xl font-black text-slate-800 dark:text-slate-100 leading-[1.1] tracking-tight mb-6">
            The enterprise <br/>
            <span className="text-[#714B67]">agentic matrix</span> <br/>
            for modern teams.
          </h1>
          <p className="text-lg text-slate-500 dark:text-slate-400 font-medium max-w-md">
            Deploy visually constructed conversational architectures. Built for scale, secured for enterprise.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-4 text-sm font-bold text-slate-400 dark:text-slate-500">
        </div>
      </div>

      {/* ── RIGHT SIDE (Form) ── */}
      <div className="flex-1 flex items-center justify-center p-8 relative overflow-y-auto">
        <div className={`w-full ${isLogin && !showOTP && !showPlanSelection && !isRegistrationSuccess && !pendingUser ? 'max-w-md' : 'max-w-2xl'} bg-white dark:bg-[#0f172a] rounded-3xl shadow-xl p-10 border border-slate-100 dark:border-slate-800 relative z-10 transition-all duration-300 my-auto`}>
          
          {pendingUser ? (
            <div className="space-y-6 animate-fade-in text-center py-4">
              {/* Top Icon depending on payment status */}
              {pendingUser.planType !== 'trial' && !pendingUser.isSubscribed ? (
                <div className="w-16 h-16 bg-[#714B67]/10 text-[#714B67] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-[#714B67]/20 animate-pulse">
                  <CreditCard size={32} />
                </div>
              ) : (
                <div className="w-16 h-16 bg-emerald-500/10 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-emerald-500/20">
                  <ShieldCheck size={32} className="text-emerald-600" />
                </div>
              )}

              <div className="space-y-2">
                <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">
                  {pendingUser.planType !== 'trial' && !pendingUser.isSubscribed 
                    ? "Subscription Activation Required" 
                    : "Account Activation Pending"}
                </h2>
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Hi {pendingUser.firstName || 'User'}, your operator environment is currently in the onboarding stage.
                </p>

                {/* Plan Summary Card */}
                <div className="my-6 p-6 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-left max-w-md mx-auto space-y-4">
                  <div className="flex justify-between items-center pb-3 border-b border-slate-150 dark:border-slate-800">
                    <span className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Plan Selected</span>
                    <span className="px-3 py-1 bg-[#714B67]/10 text-[#714B67] text-[10px] font-black uppercase tracking-wider rounded-full border border-[#714B67]/10">
                      {pendingUser.planType === 'developer' ? 'Developer' : pendingUser.planType === 'lite' ? 'Lite' : 'Free Trial'}
                    </span>
                  </div>

                  {pendingUser.planType !== 'trial' && (
                    <div className="flex justify-between items-center pb-3 border-b border-slate-150 dark:border-slate-800">
                      <span className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Billing Cycle</span>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200 capitalize">
                        {pendingUser.billingCycle || 'Monthly'}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between items-center pb-3 border-b border-slate-150 dark:border-slate-800">
                    <span className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Operator Email</span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 font-mono">
                      {pendingUser.email}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Payment Status</span>
                    <span className={`px-3 py-1 text-[10px] font-black uppercase tracking-wider rounded-full border ${
                      pendingUser.planType === 'trial'
                        ? 'bg-slate-100 text-slate-600 border-slate-205 dark:bg-slate-850 dark:text-slate-400 dark:border-slate-800'
                        : pendingUser.isSubscribed
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-450 dark:border-emerald-900/50'
                          : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-450 dark:border-amber-900/50'
                    }`}>
                      {pendingUser.planType === 'trial' 
                        ? 'Not Applicable' 
                        : pendingUser.isSubscribed 
                          ? 'Paid & Active' 
                          : 'Payment Required'}
                    </span>
                  </div>
                </div>

                {/* Subscriptions Payment Section */}
                {pendingUser.planType !== 'trial' && !pendingUser.isSubscribed ? (
                  <div className="max-w-md mx-auto space-y-4 pt-2">
                    <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-2xl text-left space-y-1">
                      <p className="text-xs font-bold text-amber-700 dark:text-amber-500 flex items-center gap-1.5">
                        <AlertCircle size={14} /> Subscription Activation Required
                      </p>
                      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 leading-relaxed">
                        To activate your account under the <strong>{pendingUser.planType === 'developer' ? 'Developer' : 'Lite'} Plan</strong> ({pendingUser.billingCycle}), please complete the secure online transaction below.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handlePayment}
                      disabled={isLoading}
                      className="w-full py-4 bg-[#714B67] hover:bg-[#56354e] text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#714B67]/25 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isLoading ? (
                        <><Activity size={16} className="animate-spin"/> Initializing Secure Gateway...</>
                      ) : (
                        <>Pay &amp; Activate Plan (₹{
                          pendingUser.planType === 'lite' 
                            ? (pendingUser.billingCycle === 'yearly' ? '5,999' : '599') 
                            : (pendingUser.billingCycle === 'yearly' ? '12,999' : '1,299')
                        })</>
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="max-w-md mx-auto space-y-4 pt-2">
                    {/* General Verification Instructions */}
                    <div className="p-4 bg-emerald-550/5 border border-emerald-500/20 rounded-2xl text-left space-y-2">
                      <p className="text-xs font-bold text-emerald-800 dark:text-emerald-450 flex items-center gap-1.5">
                        <ShieldCheck size={14} /> Next Steps for Access
                      </p>
                      <ul className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 space-y-2 leading-relaxed pl-1 list-disc list-inside">
                        <li>
                          <strong>Admin Approval:</strong> Our B2B operations team is reviewing your details. You will receive an activation email shortly once approved.
                        </li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom buttons */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 max-w-md mx-auto flex gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setPendingUser(null);
                    setIsRegistrationSuccess(false);
                    setIsLogin(true);
                  }}
                  className="flex-1 py-3 border border-slate-200 dark:border-slate-850 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-250 rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer text-center"
                >
                  Return to Login
                </button>
              </div>
            </div>
          ) : isRegistrationSuccess ? (
            <div className="space-y-6 animate-fade-in text-center py-6">
              <div className="w-16 h-16 bg-[#714B67]/10 text-[#714B67] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-[#714B67]/20">
                <Mail size={32} className="animate-pulse" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">Registration Query Sent</h2>
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Your B2B operator registration request was sent successfully to the Super Admin.
                </p>
                <div className="my-4 p-4 bg-[#714B67]/5 border border-[#714B67]/20 rounded-2xl text-left max-w-md mx-auto space-y-2">
                  <p className="text-sm font-bold text-[#714B67] flex items-center gap-2">
                    <AlertCircle size={16} /> Pending Approval
                  </p>
                  <p className="text-xs font-semibold text-slate-655 dark:text-slate-400 leading-relaxed">
                    Your account is currently pending approval from the Super Admin. You will be notified once it is approved.
                  </p>
                </div>
                <p className="text-sm font-semibold text-slate-550 dark:text-slate-400 max-w-md mx-auto mt-4">
                  Once approved by the Super Admin, you will be allowed to log in.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsRegistrationSuccess(false);
                  setIsLogin(true);
                }}
                className="mt-6 px-6 py-3 bg-[#714B67] hover:bg-[#56354e] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-md transition-all cursor-pointer"
              >
                Go to Login
              </button>
            </div>
          ) : showPlanSelection ? (
            <div className="space-y-6 animate-fade-in max-w-xl mx-auto text-center">
              <div className="w-16 h-16 bg-[#714B67]/10 text-[#714B67] rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm border border-[#714B67]/20">
                <Bot size={32} className="animate-pulse" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-black text-slate-855 dark:text-white tracking-tight">Choose Your Onboarding Plan</h2>
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Select a package to initialize your operator environment.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4">
                {/* Option 1: Sandbox Free Trial */}
                <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl p-6 flex flex-col justify-between text-left hover:border-[#714B67]/40 dark:hover:border-[#714B67]/40 transition-all group">
                  <div className="space-y-3">
                    <span className="px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-550 dark:text-slate-400 text-[9px] font-black uppercase tracking-widest rounded border border-slate-200 dark:border-slate-700">
                      Sandbox
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-slate-855 dark:text-white">Free Trial</h3>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase">₹0 for 14 Days</p>
                    </div>
                    <p className="text-xs text-slate-550 dark:text-slate-400 font-semibold leading-relaxed">
                      Access visual editor flow builders, test agents in local simulator, up to 3 active chatbot agents.
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        await API.put("/auth/profile", { plan_type: "enterprise" });
                        localStorage.setItem("pending_payment", "false");
                        navigate('/dashboard');
                      } catch (err) {
                        console.error("Failed to set onboarding plan type:", err);
                        localStorage.setItem("pending_payment", "false");
                        navigate('/dashboard');
                      }
                    }}
                    className="mt-6 w-full py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-350 rounded-xl font-black text-[11px] uppercase tracking-wider transition-all cursor-pointer text-center animate-heartbeat-box"
                  >
                    Select Free Trial
                  </button>
                </div>

                {/* Option 2: Grow Premium Plan */}
                <div className="border-2 border-[#714B67] bg-[#714B67]/5 rounded-2xl p-6 flex flex-col justify-between text-left hover:scale-[1.01] transition-all relative shadow-lg shadow-[#714B67]/5">
                  <div className="absolute -top-3 right-4 px-2 py-0.5 bg-[#714B67] text-white text-[8px] font-black uppercase tracking-wider rounded-full shadow-sm">
                    Recommended
                  </div>
                  <div className="space-y-3">
                    <span className="px-2.5 py-0.5 bg-[#714B67]/15 text-[#714B67] text-[9px] font-black uppercase tracking-widest rounded border border-[#714B67]/10">
                      Premium
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-slate-855 dark:text-white">Grow Plan</h3>
                      <p className="text-[10px] text-[#714B67] font-bold uppercase">Starting at ₹999/mo</p>
                    </div>
                    <p className="text-xs text-slate-655 dark:text-slate-400 font-semibold leading-relaxed">
                      Create unlimited chatbot agents, priority LLM inference queues, custom webhooks integration.
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        await API.put("/auth/profile", { plan_type: "paid_pending" });
                        localStorage.setItem("pending_payment", "true");
                        navigate('/plan');
                      } catch (err) {
                        console.error("Failed to set onboarding plan type:", err);
                        localStorage.setItem("pending_payment", "true");
                        navigate('/plan');
                      }
                    }}
                    className="mt-6 w-full py-2.5 bg-[#714B67] hover:bg-[#56354e] text-white rounded-xl font-black text-[11px] uppercase tracking-wider transition-all shadow-md shadow-[#714B67]/10 cursor-pointer text-center animate-heartbeat-box"
                  >
                    Select Grow Plan
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-8">
                <div className="flex lg:hidden items-center gap-3 mb-6 cursor-pointer justify-center" onClick={() => navigate('/')}>
                  <img src="/voxora_darkLogo.png" alt="Voxora" className="h-7 object-contain" />
                </div>
                <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-2">
                  {showOTP 
                    ? 'Security Verification' 
                    : isForgotPasswordMode 
                      ? (forgotPasswordStep === 1 
                          ? 'Forgot Password' 
                          : forgotPasswordStep === 2 
                            ? 'Authenticator Verification' 
                            : 'Set New Password') 
                      : isLogin 
                        ? 'Access Portal' 
                        : 'Initialize Organization'}
                </h2>
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  {showOTP 
                    ? 'Two-Factor Authentication required.' 
                    : isForgotPasswordMode 
                      ? (forgotPasswordStep === 1 
                          ? 'Enter your email to request a reset.' 
                          : forgotPasswordStep === 2 
                            ? 'Enter the code from your Authenticator app.' 
                            : 'Set a new secure password for your corporate account.') 
                      : isLogin 
                        ? 'Enter your credentials to access the dashboard.' 
                        : 'Create a new B2B operator profile.'}
                </p>
                {!isLogin && !showOTP && !isForgotPasswordMode && selectedPlan !== 'trial' && (
                  <div className="mt-4 p-3 bg-[#714B67]/5 border border-[#714B67]/10 rounded-xl flex items-center justify-between text-xs">
                    <span className="font-bold text-[#714B67] uppercase tracking-wider">
                      Selected Plan: <span className="font-black text-[#714B67]/90">{selectedPlan === 'developer' ? 'Developer' : 'Lite'}</span> ({selectedCycle})
                    </span>
                    <span className="font-black text-slate-600 dark:text-slate-400">
                      ₹{selectedPlan === 'lite' 
                        ? (selectedCycle === 'yearly' ? '5,999/yr' : '599/mo') 
                        : (selectedCycle === 'yearly' ? '12,999/yr' : '1,299/mo')}
                    </span>
                  </div>
                )}
              </div>

              {verificationSuccess && (
                <div className="mb-6 p-4 bg-emerald-50 border border-emerald-300 rounded-xl flex items-start gap-3">
                  <ShieldCheck size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-emerald-800">Email Verified Successfully!</p>
                    <p className="text-xs font-semibold text-emerald-700 mt-1">Email verified successful now wait for super admin approval.</p>
                  </div>
                </div>
              )}

              {verificationError && (
                <div className="mb-6 p-4 bg-red-50 border border-[#714B67]/30 rounded-xl flex items-start gap-3">
                  <AlertCircle size={18} className="text-[#714B67] shrink-0 mt-0.5" />
                  <p className="text-sm font-bold text-red-650">{verificationError}</p>
                </div>
              )}

              {error && (
                <div className="mb-6 p-4 bg-red-50 border border-[#714B67]/30 rounded-xl flex items-start gap-3">
                  <AlertCircle size={18} className="text-[#714B67] shrink-0 mt-0.5" />
                  <p className="text-sm font-bold text-red-600">{error}</p>
                </div>
              )}

              {showOTP ? (
                <form onSubmit={handleVerifyOTP} className="space-y-6 animate-fade-in max-w-md mx-auto">
                   <div className="text-center mb-6">
                      <div className="w-16 h-16 bg-[#DA70D6]/10 text-[#DA70D6] rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm border border-[#DA70D6]/30">
                         <ShieldCheck size={32} />
                      </div>
                      <p className="text-sm font-semibold text-slate-655 dark:text-slate-350 mt-2">
                        {setupRequired 
                          ? "Two-Factor Authentication is required. Scan the QR code below and enter the 6-digit code:" 
                          : <>Enter the 6-digit verification code from your <br/><span className="text-slate-800 dark:text-slate-200 font-bold">Authenticator App</span></>}
                      </p>
                   </div>

                   {setupRequired && qrCodeUrl && (
                     <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-4 mb-4">
                       <span className="text-[11px] font-black text-[#714B67] uppercase tracking-widest block">Scan with Authenticator</span>
                       <div className="bg-white p-3 rounded-xl inline-block shadow-sm mx-auto border border-slate-100">
                         <img src={qrCodeUrl} alt="2FA QR Code" className="w-40 h-40 mx-auto" />
                       </div>
                       <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                         Scan this QR code using Google Authenticator or Microsoft Authenticator. If scanning fails, enter this secret key manually:
                       </p>
                       <div className="bg-white dark:bg-slate-950 px-3 py-2 rounded-lg font-mono text-xs border border-slate-150 dark:border-slate-800 break-all select-all font-bold text-slate-700 dark:text-slate-200">
                         {totpSecret}
                       </div>
                     </div>
                   )}

                   <div>
                      <input
                        ref={(el) => {
                          if (el) el.focus();
                        }}
                        autoFocus
                        type="text"
                        maxLength="6"
                        value={otp}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, '');
                          setOtp(val);
                          setError('');
                        }}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        placeholder="••••••"
                        className="otp-input w-full text-center tracking-[1em] py-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-2xl font-black text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none transition-all"
                      />
                   </div>
                   <button
                     type="submit"
                     disabled={isLoading || otp.length !== 6}
                     className="w-full py-4 bg-[#714B67] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#714B67]/20 hover:bg-[#56354e] disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                   >
                      {isLoading ? <><Activity size={16} className="animate-pulse"/> Verifying...</> : "Authenticate Session"}
                   </button>
                   <button 
                     type="button" 
                     onClick={() => { setShowOTP(false); setSetupRequired(false); setQrCodeUrl(''); setTotpSecret(''); }}
                     className="w-full text-center text-sm font-bold text-slate-400 hover:text-slate-600"
                   >
                     Cancel & Go Back
                   </button>
                </form>
              ) : isForgotPasswordMode ? (
                forgotPasswordStep === 1 ? (
                  <form onSubmit={handleForgotPasswordStep1} className="space-y-5">
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Corporate Email</label>
                      <SmoothInput
                        type="email" name="email" required
                        value={formData.email} onChange={handleChange}
                        placeholder="name@company.com"
                        icon={<Mail size={16}/>}
                        autoFocus
                        className="w-full pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"
                      />
                    </div>
                    <button type="submit" disabled={isLoading} className="w-full py-4 bg-[#714B67] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#714B67]/20 hover:bg-[#56354e] hover:shadow-[#714B67]/40 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 mt-4">
                      {isLoading ? (
                        <><Activity size={16} className="animate-pulse"/> Verifying...</>
                      ) : (
                        <>Verify Email <ArrowRight size={16}/></>
                      )}
                    </button>
                    <button 
                      type="button" 
                      onClick={handleCancelForgotPassword}
                      className="w-full text-center text-sm font-bold text-slate-400 hover:text-slate-600 mt-2 block"
                    >
                      Cancel & Go Back
                    </button>
                  </form>
                ) : forgotPasswordStep === 2 ? (
                  <form onSubmit={handleForgotPasswordStep2} className="space-y-6">
                    <div className="text-center mb-6">
                      <div className="w-16 h-16 bg-[#DA70D6]/10 text-[#DA70D6] rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm border border-[#DA70D6]/30">
                        <ShieldCheck size={32} />
                      </div>
                      <p className="text-sm font-semibold text-slate-655 dark:text-slate-350 mt-2 font-mono">
                        Enter the 6-digit Authenticator code.
                      </p>
                    </div>
                    <div>
                      <input
                        ref={(el) => {
                          if (el) el.focus();
                        }}
                        autoFocus
                        type="text"
                        maxLength="6"
                        value={otp}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9]/g, '');
                          setOtp(val);
                          setError('');
                        }}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        placeholder="••••••"
                        className="otp-input w-full text-center tracking-[1em] py-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-2xl font-black text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none transition-all"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isLoading || otp.length !== 6}
                      className="w-full py-4 bg-[#714B67] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#714B67]/20 hover:bg-[#56354e] disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                    >
                      {isLoading ? <><Activity size={16} className="animate-pulse"/> Verifying...</> : "Verify Authenticator Code"}
                    </button>
                    <button 
                      type="button" 
                      onClick={handleCancelForgotPassword}
                      className="w-full text-center text-sm font-bold text-slate-400 hover:text-slate-600 mt-2 block"
                    >
                      Cancel & Go Back
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleForgotPasswordStep3} className="space-y-5">
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">New Password</label>
                      <SmoothInput
                        type="password" name="newPassword" required
                        value={newPassword} onChange={(e) => { setNewPassword(e.target.value); setError(''); }}
                        placeholder="Min 8 chars, 1 Uppercase, 1 Number"
                        icon={<Lock size={16}/>}
                        autoFocus
                        className="w-full py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Confirm New Password</label>
                      <SmoothInput
                        type="password" name="confirmPassword" required
                        value={confirmPassword} onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
                        placeholder="••••••••"
                        icon={<Lock size={16}/>}
                        className="w-full py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"
                      />
                    </div>
                    <button type="submit" disabled={isLoading} className="w-full py-4 bg-[#714B67] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#714B67]/20 hover:bg-[#56354e] hover:shadow-[#714B67]/40 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 mt-4">
                      {isLoading ? (
                        <><Activity size={16} className="animate-pulse"/> Resetting...</>
                      ) : (
                        <>Reset Password <ArrowRight size={16}/></>
                      )}
                    </button>
                    <button 
                      type="button" 
                      onClick={handleCancelForgotPassword}
                      className="w-full text-center text-sm font-bold text-slate-400 hover:text-slate-600 mt-2 block"
                    >
                      Cancel & Go Back
                    </button>
                  </form>
                )
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  
                  {/* ── LOGIN FORM ── */}
                  {isLogin ? (
                    <>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Email Address</label>
                        <SmoothInput
                          type="email" name="email" required
                          value={formData.email} onChange={handleChange}
                          placeholder="name@email.com"
                          icon={<Mail size={16}/>}
                          autoFocus
                          className="w-full pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between items-center mb-1.5">
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block">Password</label>
                          <button
                            type="button"
                            onClick={() => {
                              setIsForgotPasswordMode(true);
                              setError('');
                            }}
                            className="text-xs font-bold text-[#714B67] hover:text-[#56354e] hover:underline"
                          >
                            Forgot Password?
                          </button>
                        </div>
                        <SmoothInput
                          type="password" name="password" required
                          value={formData.password} onChange={handleChange}
                          placeholder="••••••••"
                          icon={<Lock size={16}/>}
                          className="w-full py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"
                        />
                      </div>
                    </>
                  ) : (
                    
                    /* ── REGISTER FORM (2-Column Grid) ── */
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">First Name *</label>
                        <SmoothInput type="text" name="first_name" required value={formData.first_name} onChange={handleChange} placeholder="John" icon={<User size={16}/>} className="w-full pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"/>
                      </div>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Last Name *</label>
                        <SmoothInput type="text" name="last_name" required value={formData.last_name} onChange={handleChange} placeholder="Doe" className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"/>
                      </div>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Business Name *</label>
                        <SmoothInput type="text" name="business_name" required value={formData.business_name} onChange={handleChange} placeholder="Acme Corp" icon={<Building2 size={16}/>} className="w-full pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"/>
                      </div>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Category *</label>
                        <div className="relative">
                          <Briefcase size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                          <select name="category" required value={formData.category} onChange={handleChange} className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none transition-all appearance-none cursor-pointer">
                            <option value="" disabled className="dark:bg-[#0f172a] bg-white">Select Category...</option>
                            <option value="Restaurant" className="dark:bg-[#0f172a] bg-white">Restaurant &amp; Food</option>
                            <option value="Retail" className="dark:bg-[#0f172a] bg-white">Retail / Shop</option>
                            <option value="Agency" className="dark:bg-[#0f172a] bg-white">Agency / Service</option>
                            <option value="Software" className="dark:bg-[#0f172a] bg-white">Software &amp; IT</option>
                            <option value="Other" className="dark:bg-[#0f172a] bg-white">Other</option>
                          </select>
                        </div>
                        {formData.category === 'Other' && (
                          <div className="mt-3">
                            <SmoothInput
                              type="text"
                              name="customCategory"
                              required
                              value={formData.customCategory}
                              onChange={handleChange}
                              placeholder="Please specify your category"
                              className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"
                            />
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Email Address *</label>
                        <SmoothInput type="email" name="email" required value={formData.email} onChange={handleChange} onBlur={handleBlur} placeholder="name@email.com" icon={<Mail size={16}/>} className="w-full pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"/>
                        {validationErrors.email && <p className="text-xs text-[#714B67] font-bold mt-1">{validationErrors.email}</p>}
                      </div>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Operating Region *</label>
                        <div className="relative">
                          <MapPin size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                          <select name="country" required value={formData.country} onChange={handleChange} className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none transition-all appearance-none cursor-pointer">
                            {countryData.map(c => (
                              <option key={c.name} value={c.name} className="dark:bg-[#0f172a] bg-white">
                                {c.name} ({c.code})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Mobile Number *</label>
                        <SmoothInput
                          type="text"
                          name="mobile_number"
                          required
                          value={formData.mobile_number}
                          onChange={handleChange}
                          onBlur={handleBlur}
                          placeholder="Enter mobile number"
                          icon={<span className="text-xs font-bold text-slate-500 dark:text-slate-400 font-mono pr-1">{getCountryCode(formData.country)}</span>}
                          className="w-full pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"
                        />
                        {validationErrors.mobile_number && <p className="text-xs text-[#714B67] font-bold mt-1">{validationErrors.mobile_number}</p>}
                      </div>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Secure Password *</label>
                        <SmoothInput type="password" name="password" required value={formData.password} onChange={handleChange} onBlur={handleBlur} placeholder="Min 8 chars, 1 Uppercase, 1 Number" icon={<Lock size={16}/>} className="w-full py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] transition-all"/>
                        {validationErrors.password && <p className="text-xs text-[#714B67] font-bold mt-1">{validationErrors.password}</p>}
                      </div>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">GST Number (Optional)</label>
                        <div className="relative">
                          <FileText size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                          <input type="text" name="gst_number" value={formData.gst_number} onChange={handleChange} placeholder="22AAAAA0000A1Z5" className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none transition-all uppercase"/>
                        </div>
                      </div>
                      <div>
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Website URL (Optional)</label>
                        <div className="relative">
                          <Globe size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                          <input type="text" name="website_url" value={formData.website_url} onChange={handleChange} onBlur={handleBlur} placeholder="company.com" className="w-full pl-11 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-950 focus:border-[#714B67] outline-none transition-all"/>
                        </div>
                        {validationErrors.website_url && <p className="text-xs text-[#714B67] font-bold mt-1">{validationErrors.website_url}</p>}
                      </div>
                      <div className="md:col-span-2 pt-2 pb-2">
                        <label className="flex items-center gap-3 cursor-pointer group w-fit">
                           <div className="relative flex items-center justify-center">
                             <input type="checkbox" name="agree_terms" required checked={formData.agree_terms} onChange={handleChange} className="w-5 h-5 appearance-none border-2 border-slate-300 dark:border-slate-700 rounded-md checked:bg-[#714B67] checked:border-[#714B67] transition-all cursor-pointer peer dark:bg-slate-900"/>
                             <CheckSquare size={14} className="absolute text-white opacity-0 peer-checked:opacity-100 pointer-events-none transition-opacity"/>
                           </div>
                           <span className="text-sm font-semibold text-slate-655 dark:text-slate-400 group-hover:text-slate-855 dark:group-hover:text-slate-250 transition-colors">
                             I agree to the Enterprise Terms of Service and Privacy Policy
                           </span>
                        </label>
                      </div>
                    </div>
                  )}
                  <button type="submit" disabled={isLoading} className="w-full py-4 bg-[#714B67] text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#714B67]/20 hover:bg-[#56354e] hover:shadow-[#714B67]/40 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 mt-4">
                    {isLoading ? (
                      <><Activity size={16} className="animate-pulse"/> Processing...</>
                    ) : (
                      <>{isLogin ? 'Request Access Code' : 'Register'} <ArrowRight size={16}/></>
                    )}
                  </button>
                </form>
              )}

              {!showOTP && (
                <div className="mt-8 flex items-center justify-between pt-6 border-t border-slate-100 dark:border-slate-800/60">
                  <button
                    type="button"
                    onClick={() => {
                      if (isForgotPasswordMode) {
                        handleCancelForgotPassword();
                      } else {
                        navigate('/');
                      }
                    }}
                    className="flex items-center gap-2 text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                  >
                    <ArrowLeft size={16} /> {isForgotPasswordMode ? 'Back to Login' : 'Back to Home'}
                  </button>
                  {!isForgotPasswordMode && (
                    <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 text-right">
                      {isLogin ? "Is your organization new? " : "Already provisioned? "}
                      <button 
                        type="button"
                        onClick={() => { setIsLogin(!isLogin); setError(''); }}
                        className="text-[#714B67] hover:text-[#56354e] font-black underline decoration-2 underline-offset-4"
                      >
                        {isLogin ? 'Initialize Profile' : 'Access Portal'}
                      </button>
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Floating Toast Alert Component ── */}
      {toast.show && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-2xl shadow-xl transition-all duration-300 transform translate-y-0 bg-white dark:bg-slate-900 border ${
          toast.type === 'success' 
            ? 'border-emerald-500/30 bg-emerald-50/50 text-emerald-800 dark:text-emerald-300' 
            : toast.type === 'error' 
              ? 'border-[#714B67]/30 bg-[#f3ebf0]/50 text-red-800 dark:text-red-300'
              : 'border-blue-500/30 bg-blue-50/50 text-blue-800 dark:text-blue-300'
        }`}>
          <div className={`w-2.5 h-2.5 rounded-full ${
            toast.type === 'success' 
              ? 'bg-emerald-500' 
              : toast.type === 'error' 
                ? 'bg-red-500' 
                : 'bg-blue-500'
          }`} />
          <span className="text-sm font-bold tracking-tight">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
