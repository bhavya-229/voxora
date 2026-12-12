const admin = require('firebase-admin');
const prisma = require('../lib/prisma');

let firebaseInitialized = false;

function ensureFirebaseInit() {
  if (firebaseInitialized) return;
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (!serviceAccountPath) {
    console.warn('[FCM] FIREBASE_SERVICE_ACCOUNT_PATH not set. Push notifications disabled.');
    return;
  }
  try {
    const serviceAccount = require(serviceAccountPath);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
    firebaseInitialized = true;
    console.log('[FCM] Firebase Admin SDK initialized successfully.');
  } catch (e) {
    console.error('[FCM] Failed to initialize Firebase Admin SDK:', e.message);
  }
}

/**
 * Sends a multicast FCM notification to all active staff members who have access to the pool.
 * @param {string} poolId 
 * @param {string} sessionId 
 * @param {string} channel 
 */
async function pushNotifyAgents(poolId, sessionId, channel) {
  ensureFirebaseInit();
  if (!firebaseInitialized) return;

  try {
    // 1. Get staff members with access to this pool
    const poolAccess = await prisma.staffPoolAccess.findMany({
      where: { poolId },
      include: {
        staff: {
          include: {
            fcmTokens: true
          }
        }
      }
    });

    // 2. Extract tokens
    const tokens = [];
    const seenTokens = new Set();
    for (const pa of poolAccess) {
      if (!pa.staff || !pa.staff.isActive) continue;
      for (const tokenObj of pa.staff.fcmTokens) {
        if (!seenTokens.has(tokenObj.token)) {
          tokens.push(tokenObj.token);
          seenTokens.add(tokenObj.token);
        }
      }
    }

    if (tokens.length === 0) {
      console.log(`[FCM] No devices registered to receive notifications for pool ${poolId}.`);
      return;
    }

    // Get pool name
    const pool = await prisma.agentPool.findUnique({
      where: { id: poolId },
      select: { name: true }
    });
    const poolName = pool ? pool.name : 'LiveChat Queue';

    const message = {
      tokens: tokens,
      data: {
        type: 'new_session',
        sessionId: sessionId,
        poolId: poolId,
        channel: channel,
        poolName: poolName
      },
      android: {
        priority: 'high',
        ttl: 60000 // 60 seconds TTL
      }
    };

    const response = await admin.messaging().sendEachForMulticast(message);
    console.log(`[FCM] Push notification broadcasted to ${tokens.length} devices. Success: ${response.successCount}, Failure: ${response.failureCount}`);

    // Clean up expired tokens if any
    if (response.failureCount > 0) {
      const staleTokens = [];
      response.responses.forEach((res, index) => {
        if (!res.success && res.error) {
          const code = res.error.code;
          if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
            staleTokens.push(tokens[index]);
          }
        }
      });

      if (staleTokens.length > 0) {
        await prisma.staffFcmToken.deleteMany({
          where: { token: { in: staleTokens } }
        });
        console.log(`[FCM] Cleaned up ${staleTokens.length} expired or invalid FCM registration tokens.`);
      }
    }
  } catch (err) {
    console.error('[FCM] Error broadcasting notification:', err);
  }
}

module.exports = { pushNotifyAgents };
