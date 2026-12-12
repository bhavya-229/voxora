const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const https = require('https');
const prisma = require('../lib/prisma');
const { protect } = require('../middleware/auth');

// Helper to fetch or initialize PlatformSettings
async function getPlatformSettings() {
  let settings = await prisma.platformSettings.findFirst();
  if (!settings) {
    settings = await prisma.platformSettings.create({
      data: {
        chatSessionDurationMinutes: 15,
        chatSessionRate: 2.0,
        voiceCallRatePerMinute: 5.0,
        lowBalanceThreshold: 10.0
      }
    });
  }
  return settings;
}

// Helper to make Razorpay HTTP API requests
const makeRazorpayRequest = (path, method, body) => {
  const keyId = process.env.RAZORPAY_KEY_ID || "rzp_test_T3562iaVu0HqiR";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "2ufDYrvD4l4hgG70JIv59JJW";
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  return new Promise((resolve, reject) => {
    const options = {
      hostname: "api.razorpay.com",
      port: 443,
      path,
      method,
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/json",
      },
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on("error", (err) => reject(err));
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
};

// 💳 GET WALLET BALANCE & TRANSACTIONS
router.get('/balance', protect, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        walletBalance: true,
        email: true,
        firstName: true
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const transactions = await prisma.walletTransaction.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    const rates = await getPlatformSettings();

    return res.status(200).json({
      success: true,
      walletBalance: user.walletBalance || 0,
      transactions,
      rates: {
        chatSessionDurationMinutes: rates.chatSessionDurationMinutes,
        chatSessionRate: rates.chatSessionRate,
        voiceCallRatePerMinute: rates.voiceCallRatePerMinute,
        lowBalanceThreshold: rates.lowBalanceThreshold
      }
    });
  } catch (error) {
    console.error('Error fetching wallet balance:', error);
    return res.status(500).json({ error: 'Failed to fetch wallet information.' });
  }
});

// 💳 CREATE RAZORPAY TOP-UP ORDER
router.post('/create-order', protect, async (req, res) => {
  try {
    const { amount } = req.body;
    const numAmount = parseFloat(amount);

    if (!numAmount || numAmount < 10) {
      return res.status(400).json({ error: 'Minimum top-up amount is ₹10.' });
    }

    const orderData = {
      amount: Math.round(numAmount * 100), // convert to paise
      currency: "INR",
      receipt: `w_topup_${Date.now().toString().slice(-8)}`,
      notes: {
        userId: req.user.id,
        userEmail: req.user.email || '',
        type: 'WALLET_TOPUP'
      }
    };

    const order = await makeRazorpayRequest('/v1/orders', 'POST', orderData);

    if (order.error) {
      return res.status(400).json({ error: order.error.description || 'Razorpay order creation failed.' });
    }

    return res.status(200).json({
      success: true,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: process.env.RAZORPAY_KEY_ID || "rzp_test_T3562iaVu0HqiR"
    });
  } catch (error) {
    console.error('Error creating wallet top-up order:', error);
    return res.status(500).json({ error: 'Server error creating top-up order.' });
  }
});

// 💳 VERIFY TOP-UP PAYMENT
router.post('/verify-topup', protect, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, amount } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing payment verification details.' });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET || "2ufDYrvD4l4hgG70JIv59JJW";
    const generated_signature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (generated_signature !== razorpay_signature) {
      return res.status(400).json({ error: 'Payment signature verification failed.' });
    }

    const creditAmount = parseFloat(amount);
    if (!creditAmount || creditAmount <= 0) {
      return res.status(400).json({ error: 'Invalid top-up amount.' });
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { walletBalance: true }
    });

    const newBalance = (currentUser?.walletBalance || 0) + creditAmount;

    // Update user balance and log transaction atomically
    const [updatedUser, transaction] = await prisma.$transaction([
      prisma.user.update({
        where: { id: req.user.id },
        data: { walletBalance: newBalance }
      }),
      prisma.walletTransaction.create({
        data: {
          userId: req.user.id,
          type: 'CREDIT',
          amount: creditAmount,
          balanceAfter: newBalance,
          description: `Wallet top-up via Razorpay (Payment ID: ${razorpay_payment_id})`,
          paymentId: razorpay_payment_id
        }
      })
    ]);

    return res.status(200).json({
      success: true,
      message: `Successfully added ₹${creditAmount} to your wallet.`,
      walletBalance: updatedUser.walletBalance,
      transaction
    });
  } catch (error) {
    console.error('Error verifying wallet top-up:', error);
    return res.status(500).json({ error: 'Server error verifying top-up payment.' });
  }
});

// 📂 TENANT DOWNLOAD USAGE REPORT (CSV)
router.get('/usage-report', protect, async (req, res) => {
  try {
    const transactions = await prisma.walletTransaction.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' }
    });

    let csv = "Date,Transaction ID,Type,Amount (INR),Balance After (INR),Description\n";
    for (const t of transactions) {
      const dateStr = new Date(t.createdAt).toISOString().replace(/T/, ' ').replace(/\..+/, '');
      const descEscaped = (t.description || '').replace(/"/g, '""');
      csv += `"${dateStr}","${t.id}","${t.type}",${t.amount},${t.balanceAfter},"${descEscaped}"\n`;
    }

    const filename = `wallet_usage_report_${Date.now()}.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (error) {
    console.error('Error generating tenant usage report:', error);
    return res.status(500).json({ error: 'Server error generating usage report.' });
  }
});

module.exports = router;
