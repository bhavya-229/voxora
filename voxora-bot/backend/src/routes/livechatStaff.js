const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../lib/prisma');

const JWT_SECRET = process.env.JWT_SECRET || 'livechat_staff_secret_key_change_in_prod';

// ── AUTH MIDDLEWARE (admin only — uses the main admin token) ──
const requireAdminAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  // For MVP: just check that a token exists (the main app token)
  // In production this would fully verify the JWT
  next();
};

// ── 1. GET ALL STAFF (with pool access info) ──
router.get('/', requireAdminAuth, async (req, res, next) => {
  try {
    const staff = await prisma.liveChatStaff.findMany({
      include: {
        poolAccess: {
          include: {
            pool: { select: { id: true, name: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    // Shape response to include pools array directly
    const shaped = staff.map(s => ({
      id: s.id,
      username: s.username,
      email: s.email,
      displayName: s.displayName,
      isActive: s.isActive,
      voiceModel: s.voiceModel,
      sttModel: s.sttModel,
      createdAt: s.createdAt,
      pools: s.poolAccess.map(pa => pa.pool)
    }));

    return res.status(200).json(shaped);
  } catch (err) {
    next(err);
  }
});

// ── 2. CREATE STAFF ──
router.post('/', requireAdminAuth, async (req, res, next) => {
  try {
    const { username, email, password, displayName, poolIds = [], voiceModel, sttModel } = req.body;

    if (!username?.trim() || !email?.trim() || !password?.trim()) {
      return res.status(400).json({ error: 'Username, email and password are required.' });
    }

    const passwordHash = await bcrypt.hash(password.trim(), 12);

    const newStaff = await prisma.liveChatStaff.create({
      data: {
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        passwordHash,
        displayName: displayName?.trim() || username.trim(),
        voiceModel: voiceModel || null,
        sttModel: sttModel || null,
        poolAccess: {
          create: poolIds.map(poolId => ({ poolId }))
        }
      },
      include: {
        poolAccess: {
          include: { pool: { select: { id: true, name: true } } }
        }
      }
    });

    return res.status(201).json({
      id: newStaff.id,
      username: newStaff.username,
      email: newStaff.email,
      displayName: newStaff.displayName,
      isActive: newStaff.isActive,
      voiceModel: newStaff.voiceModel,
      sttModel: newStaff.sttModel,
      pools: newStaff.poolAccess.map(pa => pa.pool)
    });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Username or email already taken.' });
    }
    next(err);
  }
});

// ── 3. UPDATE STAFF (edit details + pool access) ──
router.put('/:id', requireAdminAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { username, email, password, displayName, isActive, poolIds, voiceModel, sttModel } = req.body;

    // Build the data payload
    const updateData = {};
    if (username !== undefined) updateData.username = username.trim().toLowerCase();
    if (email !== undefined) updateData.email = email.trim().toLowerCase();
    if (displayName !== undefined) updateData.displayName = displayName?.trim();
    if (isActive !== undefined) updateData.isActive = isActive;
    if (voiceModel !== undefined) updateData.voiceModel = voiceModel || null;
    if (sttModel !== undefined) updateData.sttModel = sttModel || null;
    if (password && password.trim()) {
      updateData.passwordHash = await bcrypt.hash(password.trim(), 12);
    }

    // If poolIds provided, replace all pool access
    if (Array.isArray(poolIds)) {
      // Delete existing access then recreate
      await prisma.staffPoolAccess.deleteMany({ where: { staffId: id } });
      updateData.poolAccess = {
        create: poolIds.map(poolId => ({ poolId }))
      };
    }

    const updated = await prisma.liveChatStaff.update({
      where: { id },
      data: updateData,
      include: {
        poolAccess: {
          include: { pool: { select: { id: true, name: true } } }
        }
      }
    });

    return res.status(200).json({
      id: updated.id,
      username: updated.username,
      email: updated.email,
      displayName: updated.displayName,
      isActive: updated.isActive,
      voiceModel: updated.voiceModel,
      sttModel: updated.sttModel,
      pools: updated.poolAccess.map(pa => pa.pool)
    });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Username or email already taken.' });
    }
    next(err);
  }
});

// ── 4. DELETE STAFF ──
router.delete('/:id', requireAdminAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    await prisma.liveChatStaff.delete({ where: { id } });
    return res.status(200).json({ success: true, message: 'Staff member removed.' });
  } catch (err) {
    next(err);
  }
});

// ── 5. STAFF LOGIN (for the LiveChat CRM app) ──
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username?.trim() || !password?.trim()) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    // Allow login by username OR email
    const staff = await prisma.liveChatStaff.findFirst({
      where: {
        OR: [
          { username: username.trim().toLowerCase() },
          { email: username.trim().toLowerCase() }
        ]
      },
      include: {
        poolAccess: {
          include: { pool: { select: { id: true, name: true } } }
        }
      }
    });

    if (!staff) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    if (!staff.isActive) {
      return res.status(403).json({ error: 'Your account has been deactivated. Contact your admin.' });
    }

    const isValid = await bcrypt.compare(password.trim(), staff.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const token = jwt.sign(
      { staffId: staff.id, username: staff.username },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    return res.status(200).json({
      token,
      staff: {
        id: staff.id,
        username: staff.username,
        email: staff.email,
        displayName: staff.displayName,
        voiceModel: staff.voiceModel,
        sttModel: staff.sttModel,
        pools: staff.poolAccess.map(pa => pa.pool)
      }
    });
  } catch (err) {
    next(err);
  }
});

// ── 6. VERIFY STAFF TOKEN (used by LiveChat app on page load) ──
router.get('/me', async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token required.' });
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }

    const staff = await prisma.liveChatStaff.findUnique({
      where: { id: decoded.staffId },
      include: {
        poolAccess: {
          include: { pool: { select: { id: true, name: true } } }
        }
      }
    });

    if (!staff || !staff.isActive) {
      return res.status(401).json({ error: 'Account not found or deactivated.' });
    }

    return res.status(200).json({
      id: staff.id,
      username: staff.username,
      email: staff.email,
      displayName: staff.displayName,
      voiceModel: staff.voiceModel,
      sttModel: staff.sttModel,
      pools: staff.poolAccess.map(pa => pa.pool)
    });
  } catch (err) {
    next(err);
  }
});

// ── 7. REGISTER FCM DEVICE TOKEN ──
router.post('/fcm-token', async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token required.' });
    }
    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }

    const { fcmToken } = req.body;
    if (!fcmToken || typeof fcmToken !== 'string') {
      return res.status(400).json({ error: 'fcmToken is required.' });
    }

    await prisma.staffFcmToken.upsert({
      where: { token: fcmToken },
      update: { staffId: decoded.staffId },
      create: { staffId: decoded.staffId, token: fcmToken }
    });

    return res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
});

// ── 8. REMOVE FCM DEVICE TOKEN ──
router.delete('/fcm-token', async (req, res, next) => {
  try {
    const { fcmToken } = req.body;
    if (!fcmToken) return res.status(400).json({ error: 'fcmToken required.' });

    await prisma.staffFcmToken.deleteMany({ where: { token: fcmToken } });
    return res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
