const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../lib/prisma");
const fs = require("fs");
const path = require("path");

const PRICING_FILE = path.join(__dirname, "../pricing.json");
const otplib = require("otplib");
const QRCode = require("qrcode");

const JWT_SECRET = () =>
  process.env.JWT_SECRET || "super_secret_livepos_key_for_sumit_2026";

const signToken = (user, sessionId) =>
  jwt.sign({ id: user.id, email: user.email, sessionId }, JWT_SECRET(), {
    expiresIn: "24h",
  });

const publicUserFields = (user) => ({
  id: user.id,
  email: user.email,
  first_name: user.firstName,
  last_name: user.lastName,
  business_name: user.businessName,
  country: user.country,
});

const otpStore = new Map();

const register = async (req, res) => {
  try {
    const {
      first_name,
      last_name,
      email,
      password,
      business_name,
      mobile_number,
      category,
      gst_number,
      website_url,
      country,
      agree_terms,
      plan_type,
      billing_cycle,
    } = req.body;

    if (
      !first_name ||
      !email ||
      !password ||
      !business_name ||
      !mobile_number ||
      !category
    ) {
      return res
        .status(400)
        .json({ error: "Please fill in all required fields." });
    }

    if (!agree_terms) {
      return res
        .status(400)
        .json({ error: "You must agree to the Terms and Conditions." });
    }



    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        error:
          "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.",
      });
    }

    const mobileRegex = /^\d{10}$/;
    if (!mobileRegex.test(mobile_number)) {
      return res
        .status(400)
        .json({ error: "Mobile number must be exactly 10 digits." });
    }

    if (gst_number) {
      const gstRegex =
        /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
      if (!gstRegex.test(gst_number.toUpperCase())) {
        return res.status(400).json({ error: "Invalid GST Number format." });
      }
    }

    if (website_url) {
      const urlRegex =
        /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/;
      if (!urlRegex.test(website_url)) {
        return res.status(400).json({ error: "Invalid Website URL format." });
      }
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res
        .status(400)
        .json({ error: "This email is already registered." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const selectedCountry = country || "India";

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: first_name,
        lastName: last_name || null,
        businessName: business_name,
        mobileNumber: mobile_number,
        category,
        gstNumber: gst_number ? gst_number.toUpperCase() : null,
        websiteUrl: website_url || null,
        country: selectedCountry,
        is2faEnabled: true,
        approvedByAdmin: false,
        planType: plan_type || "trial",
        billingCycle: billing_cycle || "monthly",
      },
    });

    await prisma.workspace.create({
      data: {
        name: `${business_name} Workspace`,
        planType: "enterprise",
        ownerId: user.id,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Registration successful. You can now log in.",
    });
  } catch (err) {
    console.error("Register Error:", err);
    return res.status(500).json({ error: "Server error during registration." });
  }
};

const sendRegistrationOTP = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Email is required." });
    }
    
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(400).json({ error: "This email is already registered." });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = Date.now() + 15 * 60 * 1000;
    otpStore.set(email.toLowerCase(), { otp, expires });

    const sendEmail = require("../utils/sendEmail");
    try {
      await sendEmail({
        email,
        subject: "Voxora Registration Verification Code",
        message: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #714B67; text-align: center;">Verify Your Email</h2>
            <p>Hello,</p>
            <p>Thank you for initiating registration with Voxora. To complete your setup, please use the 6-digit verification code below:</p>
            <div style="font-size: 28px; font-weight: bold; text-align: center; margin: 30px 0; letter-spacing: 5px; color: #714B67;">${otp}</div>
            <p style="color: #71717a; font-size: 13px;">This verification code is valid for 15 minutes. If you did not request this code, please ignore this email.</p>
          </div>
        `
      });
      console.log(`✉️ OTP sent to ${email}: ${otp}`);
      return res.status(200).json({ success: true, message: "OTP sent successfully." });
    } catch (emailErr) {
      console.error("OTP email sending failed:", emailErr);
      return res.status(500).json({ error: "Failed to send registration OTP email. Please try again." });
    }
  } catch (err) {
    console.error("Send Registration OTP Error:", err);
    return res.status(500).json({ error: "Failed to send registration OTP." });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ error: "Please provide an email and password" });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res
        .status(401)
        .json({ error: "Invalid authentication credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res
        .status(401)
        .json({ error: "Invalid authentication credentials" });
    }


    if (!user.approvedByAdmin) {
      return res.status(403).json({
        error: "Your request is pending super admin approval. Once approved, you can login.",
        pending: true,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          mobileNumber: user.mobileNumber,
          planType: user.planType,
          billingCycle: user.billingCycle,
          isSubscribed: user.isSubscribed
        }
      });
    }

    if (user.is2faEnabled) {
      if (!user.twoFactorSecret) {
        // Enforce first-time 2FA setup
        const secret = otplib.generateSecret();
        const otpauth = otplib.generateURI({ secret, label: user.email, issuer: "Voxora" });
        const qrCodeUrl = await QRCode.toDataURL(otpauth);

        console.log(`🔒 TOTP enrollment generated for first-time login: ${user.email}`);

        return res.status(200).json({
          success: true,
          require2FA: true,
          setupRequired: true,
          qrCodeUrl,
          secret,
          email: user.email,
        });
      } else {
        // Regular 2FA verify prompt
        console.log(`🔒 TOTP verification required for login: ${user.email}`);

        return res.status(200).json({
          success: true,
          require2FA: true,
          setupRequired: false,
          email: user.email,
        });
      }
    }

    // If 2FA is disabled (fallback)
    const { v4: uuidv4 } = require("uuid");
    const sessionId = uuidv4();
    await prisma.user.update({
      where: { id: user.id },
      data: { currentSessionId: sessionId, lastLoginAt: new Date() },
    });

    const token = signToken(user, sessionId);

    return res.status(200).json({
      success: true,
      token,
      user: publicUserFields(user),
    });
  } catch (error) {
    console.error("Login Error:", error);
    return res.status(500).json({ error: "Server error during login." });
  }
};

const verifyOTP = async (req, res) => {
  try {
    const { email, otp, secret } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ error: "Please provide email and OTP." });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: "User not found." });
    }

    let isValid = false;
    const activeSecret = user.twoFactorSecret || secret;
    if (activeSecret) {
      const verifyResult = await otplib.verify({ token: otp, secret: activeSecret });
      isValid = !!verifyResult.valid;
    }

    // Fallback: Check database email/phone OTP
    const now = new Date();
    const isDbOtpValid =
      user.otp === otp && user.otpExpiresAt && user.otpExpiresAt >= now;

    if (isDbOtpValid) {
      isValid = true;
    }

    if (!isValid) {
      return res.status(401).json({ error: "Invalid verification code." });
    }

    // Save secret to database if this is the first setup verification
    if (!user.twoFactorSecret && secret) {
      await prisma.user.update({
        where: { id: user.id },
        data: { twoFactorSecret: secret },
      });
      console.log(`🔒 TOTP 2FA enabled successfully for user: ${user.email}`);
    }

    // Clear old SMS/Email OTP if active
    try {
      const { clearOtp } = require("../utils/authOtp");
      await clearOtp(user.id);
    } catch (e) {}

    const { v4: uuidv4 } = require("uuid");
    const sessionId = uuidv4();


    if (!user.approvedByAdmin) {
      return res.status(403).json({ error: "Your request is pending super admin approval. Once approved, you can login." });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { currentSessionId: sessionId, lastLoginAt: new Date() },
    });

    const token = signToken(user, sessionId);
    return res.status(200).json({
      success: true,
      token,
      user: publicUserFields(user),
    });
  } catch (error) {
    console.error("OTP Verification Error:", error);
    return res.status(500).json({ error: "Server error during verification." });
  }
};

const logout = async (req, res) => {
  try {
    res.cookie("token", "none", {
      expires: new Date(Date.now() + 10 * 1000),
      httpOnly: true,
    });
    return res
      .status(200)
      .json({ success: true, data: "User logged out successfully" });
  } catch (error) {
    return res.status(500).json({ error: "Server error during logout." });
  }
};

const getMe = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        businessName: true,
        mobileNumber: true,
        category: true,
        country: true,
        createdAt: true,
        isSubscribed: true,
        planType: true,
        billingCycle: true,
        paymentId: true,
        subscriptionStartsAt: true,
        subscriptionEndsAt: true,
        workspaces: {
          select: {
            planType: true,
          }
        }
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, error: "User not found" });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.firstName,
        last_name: user.lastName,
        business_name: user.businessName,
        mobile_number: user.mobileNumber,
        category: user.category,
        country: user.country,
        created_at: user.createdAt,
        is_subscribed: user.isSubscribed || false,
        plan_type: user.planType || "free",
        billing_cycle: user.billingCycle || null,
        payment_id: user.paymentId || null,
        subscription_starts_at: user.subscriptionStartsAt || null,
        subscription_ends_at: user.subscriptionEndsAt || null,
      },
    });
  } catch (error) {
    console.error("getMe Error:", error);
    return res.status(500).json({ error: "Server error fetching profile." });
  }
};

const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      first_name,
      last_name,
      business_name,
      mobile_number,
      category,
      country,
      email,
      plan_type,
    } = req.body;

    if (mobile_number && !/^\d{10}$/.test(mobile_number)) {
      return res
        .status(400)
        .json({ error: "Mobile number must be exactly 10 digits." });
    }

    const dataToUpdate = {
      firstName: first_name?.trim(),
      lastName: last_name?.trim(),
      businessName: business_name?.trim(),
      mobileNumber: mobile_number?.trim(),
      category: category?.trim(),
      country: country?.trim(),
    };

    if (email && email.trim()) {
      const emailTrimmed = email.trim();
      const currentUser = await prisma.user.findUnique({ where: { id: userId } });
      if (currentUser.email !== emailTrimmed) {
        const existing = await prisma.user.findUnique({ where: { email: emailTrimmed } });
        if (existing) {
          return res.status(400).json({ error: "This email is already registered." });
        }
        
        dataToUpdate.email = emailTrimmed;
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: dataToUpdate,
    });

    if (plan_type && plan_type.trim()) {
      const workspace = await prisma.workspace.findFirst({
        where: { ownerId: userId }
      });
      if (workspace) {
        await prisma.workspace.update({
          where: { id: workspace.id },
          data: { planType: plan_type.trim() }
        });
      }
    }

    console.log(
      `💾 [AUTH DB] Identity attributes committed successfully for User ID: ${userId}`
    );

    return res.status(200).json({
      success: true,
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        first_name: updatedUser.firstName,
        last_name: updatedUser.lastName,
        business_name: updatedUser.businessName,
        mobile_number: updatedUser.mobileNumber,
        category: updatedUser.category,
        country: updatedUser.country,
      },
    });
  } catch (error) {
    console.error("Update Profile Error:", error);
    return res
      .status(500)
      .json({ error: "Server error during profile updates." });
  }
};

const changePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { old_password, new_password } = req.body;

    if (!old_password || !new_password) {
      return res
        .status(400)
        .json({ error: "Please provide old and new passwords." });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    const isMatch = await bcrypt.compare(old_password, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({ error: "Incorrect old password." });
    }

    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(new_password)) {
      return res.status(400).json({
        error:
          "New password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.",
      });
    }

    const newPasswordHash = await bcrypt.hash(new_password, 10);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newPasswordHash },
    });

    return res.status(200).json({
      success: true,
      message: "Password changed successfully.",
    });
  } catch (error) {
    console.error("Change Password Error:", error);
    return res
      .status(500)
      .json({ error: "Server error during password update." });
  }
};

const getPricing = async (req, res) => {
  try {
    let pricing = { monthly: 599, yearly: 5999 };
    if (fs.existsSync(PRICING_FILE)) {
      try {
        const fileData = fs.readFileSync(PRICING_FILE, "utf-8");
        pricing = JSON.parse(fileData);
      } catch (err) {
        console.error("Error reading pricing file:", err);
      }
    }
    return res.status(200).json({ success: true, ...pricing });
  } catch (error) {
    console.error("getPricing error:", error);
    return res.status(500).json({ error: "Server error fetching pricing plans." });
  }
};

const updatePricing = async (req, res) => {
  try {
    const { monthly, yearly } = req.body;
    if (monthly === undefined || yearly === undefined) {
      return res.status(400).json({ error: "Please provide monthly and yearly prices." });
    }
    const mPrice = Number(monthly);
    const yPrice = Number(yearly);
    if (isNaN(mPrice) || isNaN(yPrice) || mPrice < 0 || yPrice < 0) {
      return res.status(400).json({ error: "Prices must be positive numbers." });
    }
    const pricing = { monthly: mPrice, yearly: yPrice };
    fs.writeFileSync(PRICING_FILE, JSON.stringify(pricing, null, 2), "utf-8");
    return res.status(200).json({ success: true, ...pricing });
  } catch (error) {
    console.error("updatePricing error:", error);
    return res.status(500).json({ error: "Server error saving pricing updates." });
  }
};

const https = require("https");
const crypto = require("crypto");

const makeRazorpayRequest = (path, method, body) => {
  return new Promise((resolve, reject) => {
    const keyId = process.env.RAZORPAY_KEY_ID || "rzp_live_T5ScZTmMZAxtFl";
    const keySecret = process.env.RAZORPAY_KEY_SECRET || "BqJogUbtJzjIpy1o3OO3TQGm";
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    const data = body ? JSON.stringify(body) : "";
    const options = {
      hostname: "api.razorpay.com",
      port: 443,
      path: path,
      method: method,
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Basic ${auth}`,
        "Content-Length": Buffer.byteLength(data)
      }
    };

    const req = https.request(options, (res) => {
      let responseBody = "";
      res.on("data", (d) => {
        responseBody += d;
      });
      res.on("end", () => {
        try {
          resolve(JSON.parse(responseBody));
        } catch (err) {
          reject(err);
        }
      });
    });

    req.on("error", (error) => {
      reject(error);
    });

    req.write(data);
    req.end();
  });
};

const createOrder = async (req, res) => {
  try {
    const { amount, currency } = req.body;
    if (!amount) {
      return res.status(400).json({ error: "Amount is required" });
    }

    const order = await makeRazorpayRequest("/v1/orders", "POST", {
      amount: Math.round(amount * 100), // convert to paise
      currency: currency || "INR",
      receipt: `receipt_${Date.now()}`
    });

    if (order.error) {
      return res.status(400).json({ error: order.error.description || "Razorpay order creation failed" });
    }

    return res.status(200).json({ success: true, order });
  } catch (error) {
    console.error("createOrder error:", error);
    return res.status(500).json({ error: "Server error creating Razorpay order." });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan_type, billing_cycle } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: "Payment details are incomplete" });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET || "BqJogUbtJzjIpy1o3OO3TQGm";
    const generated_signature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (generated_signature !== razorpay_signature) {
      return res.status(400).json({ error: "Payment signature verification failed" });
    }

    const userId = req.user.id;
    const targetPlan = plan_type || "grow";
    const cycle = billing_cycle || "monthly";

    // SECURITY FIX: Verify the order amount matches the requested plan price
    let pricing = { monthly: 599, yearly: 5999 };
    const fs = require("fs");
    const path = require("path");
    const PRICING_FILE_LOCAL = path.join(__dirname, "../pricing.json");
    if (fs.existsSync(PRICING_FILE_LOCAL)) {
      try {
        pricing = JSON.parse(fs.readFileSync(PRICING_FILE_LOCAL, "utf-8"));
      } catch (err) { console.error("Error reading pricing", err); }
    }
    const expectedAmount = (cycle.toLowerCase() === "yearly" ? pricing.yearly : pricing.monthly) * 100;

    const rzpOrder = await makeRazorpayRequest(`/v1/orders/${razorpay_order_id}`, "GET");
    if (!rzpOrder || rzpOrder.error || rzpOrder.amount < expectedAmount) {
      return res.status(400).json({ error: "Payment amount verification failed or order invalid" });
    }

    // Update the user details
    const currentUser = await prisma.user.findUnique({
      where: { id: userId }
    });

    const now = new Date();
    let startsAt = now;
    let endsAt = new Date();
    const cycleDays = cycle.toLowerCase() === "yearly" ? 365 : 30;

    if (currentUser && currentUser.isSubscribed && currentUser.subscriptionEndsAt && currentUser.subscriptionEndsAt > now) {
      startsAt = currentUser.subscriptionStartsAt || now;
      endsAt = new Date(currentUser.subscriptionEndsAt);
      endsAt.setDate(endsAt.getDate() + cycleDays);
    } else {
      endsAt.setDate(now.getDate() + cycleDays);
    }
    
    await prisma.user.update({
      where: { id: userId },
      data: {
        isSubscribed: true,
        planType: targetPlan.toLowerCase(),
        billingCycle: cycle.toLowerCase(),
        paymentId: razorpay_payment_id,
        subscriptionStartsAt: startsAt,
        subscriptionEndsAt: endsAt
      }
    });

    // Sync Workspace plan type
    const workspace = await prisma.workspace.findFirst({
      where: { ownerId: userId }
    });
    
    if (workspace) {
      await prisma.workspace.update({
        where: { id: workspace.id },
        data: { 
          planType: targetPlan.toLowerCase()
        }
      });
    }

    return res.status(200).json({ success: true, message: "Payment verified successfully and plan updated." });
  } catch (error) {
    console.error("verifyPayment error:", error);
    return res.status(500).json({ error: "Server error verifying payment." });
  }
};

const sendEmail = require("../utils/sendEmail");

const requestCustomPack = async (req, res) => {
  try {
    const { peopleCount, durationDays, companySize, supportLevel, comments } = req.body;
    const user = req.user;

    const emailSubject = `Custom Plan Request from ${user.first_name} ${user.last_name || ""}`;
    const emailBody = `
      <h3>New Custom Plan Inquiry</h3>
      <p><strong>User:</strong> ${user.first_name} ${user.last_name || ""} (${user.email})</p>
      <p><strong>Business:</strong> ${user.business_name || "N/A"}</p>
      <p><strong>Number of People:</strong> ${peopleCount}</p>
      <p><strong>Duration Needed (Days):</strong> ${durationDays}</p>
      <p><strong>Company Size Group:</strong> ${companySize}</p>
      <p><strong>Support Service Tier Requested:</strong> ${supportLevel}</p>
      <p><strong>Comments / Special Notes:</strong> ${comments || "None"}</p>
    `;

    // Send email to support
    sendEmail({
      email: "mwx.sumit@gmail.com",
      subject: emailSubject,
      message: emailBody
    }).catch(err => console.error("Support plan request email failed:", err));

    return res.status(200).json({ success: true, message: "Custom plan details routed to support successfully." });
  } catch (error) {
    console.error("requestCustomPack error:", error);
    return res.status(500).json({ error: "Server failed to deliver custom package request to support." });
  }
};

// 🌐 Public landing-page "Custom Plan" quote request -- no login required, since this is
// submitted by anonymous website visitors, not logged-in users like requestCustomPack above.
const requestPublicCustomQuote = async (req, res) => {
  try {
    const { name, email, company, teamSize, requirements } = req.body;

    if (!name?.trim() || !email?.trim() || !requirements?.trim()) {
      return res.status(400).json({ error: "Name, email and requirements are required." });
    }

    const emailSubject = `Custom Plan Quote Request from ${name}`;
    const emailBody = `
      <h3>New Custom Plan Inquiry (Landing Page)</h3>
      <p><strong>Name:</strong> ${name}</p>
      <p><strong>Email:</strong> ${email}</p>
      <p><strong>Company:</strong> ${company || "N/A"}</p>
      <p><strong>Team Size:</strong> ${teamSize || "N/A"}</p>
      <p><strong>Requirements:</strong><br/>${requirements}</p>
    `;

    await sendEmail({
      email: "mwx.sumit@gmail.com",
      subject: emailSubject,
      message: emailBody
    });

    return res.status(200).json({ success: true, message: "Custom plan request sent successfully." });
  } catch (error) {
    console.error("requestPublicCustomQuote error:", error);
    return res.status(500).json({ error: "Server failed to deliver custom quote request to support." });
  }
};

const createPublicOrder = async (req, res) => {
  try {
    const { amount, currency } = req.body;
    if (!amount) {
      return res.status(400).json({ error: "Amount is required" });
    }

    const order = await makeRazorpayRequest("/v1/orders", "POST", {
      amount: Math.round(amount * 100), // convert to paise
      currency: currency || "INR",
      receipt: `receipt_${Date.now()}`
    });

    if (order.error) {
      return res.status(400).json({ error: order.error.description || "Razorpay order creation failed" });
    }

    return res.status(200).json({ success: true, order });
  } catch (error) {
    console.error("createPublicOrder error:", error);
    return res.status(500).json({ error: "Server error creating Razorpay order." });
  }
};

const verifyPublicPayment = async (req, res) => {
  try {
    const { email, razorpay_order_id, razorpay_payment_id, razorpay_signature, plan_type, billing_cycle } = req.body;
    if (!email || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: "Payment details are incomplete" });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET || "BqJogUbtJzjIpy1o3OO3TQGm";
    const generated_signature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (generated_signature !== razorpay_signature) {
      return res.status(400).json({ error: "Payment signature verification failed" });
    }

    const targetPlan = plan_type || "grow";
    const cycle = billing_cycle || "monthly";

    // SECURITY FIX: Verify the order amount matches the requested plan price
    let pricing = { monthly: 599, yearly: 5999 };
    const fs = require("fs");
    const path = require("path");
    const PRICING_FILE_LOCAL = path.join(__dirname, "../pricing.json");
    if (fs.existsSync(PRICING_FILE_LOCAL)) {
      try {
        pricing = JSON.parse(fs.readFileSync(PRICING_FILE_LOCAL, "utf-8"));
      } catch (err) { }
    }
    const expectedAmount = (cycle.toLowerCase() === "yearly" ? pricing.yearly : pricing.monthly) * 100;

    const rzpOrder = await makeRazorpayRequest(`/v1/orders/${razorpay_order_id}`, "GET");
    if (!rzpOrder || rzpOrder.error || rzpOrder.amount < expectedAmount) {
      return res.status(400).json({ error: "Payment amount verification failed or order invalid" });
    }

    // Find and update the user by email
    const updatedUser = await prisma.user.update({
      where: { email: email.toLowerCase() },
      data: {
        isSubscribed: true,
        planType: targetPlan,
        billingCycle: cycle,
        paymentId: razorpay_payment_id,
        subscriptionStartsAt: new Date(),
        subscriptionEndsAt: cycle === "yearly" 
          ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) 
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      }
    });

    return res.status(200).json({ success: true, user: publicUserFields(updatedUser) });
  } catch (error) {
    console.error("verifyPublicPayment error:", error);
    return res.status(500).json({ error: "Server error verifying Razorpay payment." });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Email is required." });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (!user) {
      return res.status(404).json({ error: "No account found with this email address." });
    }

    return res.status(200).json({
      success: true,
      message: "User verified. Please enter Authenticator code."
    });
  } catch (err) {
    console.error("Forgot Password Error:", err);
    return res.status(500).json({ error: "Server error during forgot password request." });
  }
};

const verifyReset2FA = async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ error: "Please provide email and Authenticator code." });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    if (!user.twoFactorSecret) {
      return res.status(400).json({ error: "2FA is not set up for this user." });
    }

    const verifyResult = await otplib.verify({ token: code, secret: user.twoFactorSecret });
    const isValid = !!verifyResult.valid;

    if (!isValid) {
      return res.status(401).json({ error: "Invalid Authenticator code." });
    }

    // Generate random 6-digit OTP code (like standard mail OTP)
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

    await prisma.user.update({
      where: { id: user.id },
      data: {
        otp: otp,
        otpExpiresAt: expires
      }
    });

    return res.status(200).json({ success: true, token: otp });
  } catch (err) {
    console.error("Verify Reset 2FA Error:", err);
    return res.status(500).json({ error: "Server error during 2FA verification." });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { email, token, new_password, newPassword } = req.body;
    const targetPassword = new_password || newPassword;

    if (!email || !token || !targetPassword) {
      return res.status(400).json({ error: "Please fill in all required fields." });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    if (!user.otp || user.otp !== token) {
      return res.status(400).json({ error: "Invalid or expired reset token." });
    }

    const now = new Date();
    if (!user.otpExpiresAt || user.otpExpiresAt < now) {
      return res.status(400).json({ error: "Reset token has expired. Please request a new one." });
    }

    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(targetPassword)) {
      return res.status(400).json({
        error:
          "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.",
      });
    }

    const passwordHash = await bcrypt.hash(targetPassword, 10);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        otp: null,
        otpExpiresAt: null
      }
    });

    return res.status(200).json({
      success: true,
      message: "Your password has been successfully reset. You can now log in with your new password."
    });
  } catch (err) {
    console.error("Reset Password Error:", err);
    return res.status(500).json({ error: "Server error during password reset." });
  }
};

module.exports = {
  forgotPassword,
  verifyReset2FA,
  resetPassword,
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
  requestCustomPack,
  requestPublicCustomQuote,
  sendRegistrationOTP,

  createPublicOrder,
  verifyPublicPayment,
};

