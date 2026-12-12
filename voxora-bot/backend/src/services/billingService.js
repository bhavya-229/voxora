const prisma = require('../lib/prisma');

// Helper to fetch or initialize default global PlatformSettings
async function getGlobalRates() {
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

/**
 * 🔒 Check if tenant has sufficient balance
 * @param {string} tenantId 
 * @returns {Promise<boolean>}
 */
async function checkWalletBalance(tenantId) {
  if (!tenantId) return false;
  
  try {
    const user = await prisma.user.findUnique({
      where: { id: tenantId },
      select: { walletBalance: true }
    });
    
    if (!user) return false;
    
    // Allow if balance is strictly positive
    return (user.walletBalance || 0) > 0;
  } catch (err) {
    console.error("Error checking wallet balance:", err);
    return false;
  }
}

/**
 * 💬 Deduct Chat Session Billed blocks
 * @param {string} sessionId 
 * @param {number} durationSeconds 
 */
async function deductChatSession(sessionId, durationSeconds) {
  if (!sessionId || !durationSeconds || durationSeconds <= 0) return;
  
  try {
    // 1. Find the session, agent, and tenant
    const session = await prisma.chatSession.findUnique({
      where: { id: sessionId },
      include: {
        agent: {
          include: {
            createdBy: true
          }
        }
      }
    });
    
    const tenant = session?.agent?.createdBy;
    if (!tenant) {
      console.warn(`[BillingService] No tenant found for Chat Session: ${sessionId}`);
      return;
    }
    
    // 2. Resolve pricing: custom rate or global fallback
    const globalRates = await getGlobalRates();
    const chatRate = tenant.customChatSessionRate !== null && tenant.customChatSessionRate !== undefined
      ? tenant.customChatSessionRate
      : globalRates.chatSessionRate;
      
    // 3. Calculate sessions: 15-minute blocks (900 seconds)
    // Formula: 15m 1s rolls into 2nd session (Math.ceil)
    const blockDuration = (globalRates.chatSessionDurationMinutes || 15) * 60;
    const sessionBlocks = Math.ceil(durationSeconds / blockDuration);
    const totalCost = sessionBlocks * chatRate;
    
    if (totalCost <= 0) return;
    
    // Check if already billed
    const existingTx = await prisma.walletTransaction.findFirst({
      where: { sessionId: sessionId, type: 'DEBIT' }
    });
    
    if (existingTx) {
      console.log(`[BillingService] Session ${sessionId} is already billed.`);
      return;
    }
    
    // 4. Update balance and create transaction atomically
    const newBalance = (tenant.walletBalance || 0) - totalCost;
    
    await prisma.$transaction([
      prisma.user.update({
        where: { id: tenant.id },
        data: { walletBalance: { decrement: totalCost } }
      }),
      prisma.walletTransaction.create({
        data: {
          userId: tenant.id,
          type: 'DEBIT',
          amount: totalCost,
          balanceAfter: newBalance,
          description: `Chat Session Billing (Blocks: ${sessionBlocks}, Duration: ${Math.floor(durationSeconds / 60)}m ${durationSeconds % 60}s)`,
          sessionId: sessionId
        }
      })
    ]);
    
    console.log(`[BillingService] Deducted ₹${totalCost} from Tenant ${tenant.email} for Chat Session ${sessionId}`);
  } catch (err) {
    console.error("Error billing chat session:", err);
  }
}

/**
 * 📞 Deduct Voice Call Billing (Fractional per-second rate)
 * @param {string} sessionId 
 * @param {number} durationSeconds 
 */
async function deductVoiceCall(sessionId, durationSeconds) {
  if (!sessionId || !durationSeconds || durationSeconds <= 0) return;
  
  try {
    // 1. Find the session, agent, and tenant
    const session = await prisma.chatSession.findUnique({
      where: { id: sessionId },
      include: {
        agent: {
          include: {
            createdBy: true
          }
        }
      }
    });
    
    const tenant = session?.agent?.createdBy;
    if (!tenant) {
      console.warn(`[BillingService] No tenant found for Voice Session: ${sessionId}`);
      return;
    }
    
    // 2. Resolve pricing: custom rate or global fallback
    const globalRates = await getGlobalRates();
    const voiceRatePerMin = tenant.customVoiceCallRatePerMinute !== null && tenant.customVoiceCallRatePerMinute !== undefined
      ? tenant.customVoiceCallRatePerMinute
      : globalRates.voiceCallRatePerMinute;
      
    // 3. Billed in 30-second blocks
    const blocks = Math.ceil(durationSeconds / 30);
    const totalCost = blocks * (voiceRatePerMin / 2);
    
    if (totalCost <= 0) return;
    
    // Check if already billed
    const existingTx = await prisma.walletTransaction.findFirst({
      where: { sessionId: sessionId, type: 'DEBIT' }
    });
    
    if (existingTx) {
      console.log(`[BillingService] Session ${sessionId} is already billed.`);
      return;
    }
    
    // 4. Update balance and create transaction atomically
    const newBalance = (tenant.walletBalance || 0) - totalCost;
    
    await prisma.$transaction([
      prisma.user.update({
        where: { id: tenant.id },
        data: { walletBalance: { decrement: totalCost } }
      }),
      prisma.walletTransaction.create({
        data: {
          userId: tenant.id,
          type: 'DEBIT',
          amount: totalCost,
          balanceAfter: newBalance,
          description: `Voice Call Billing (Duration: ${durationSeconds} seconds, Blocks: ${blocks}, Rate: ₹${voiceRatePerMin}/min)`,
          sessionId: sessionId
        }
      })
    ]);
    
    console.log(`[BillingService] Deducted ₹${totalCost.toFixed(2)} from Tenant ${tenant.email} for Voice Call ${sessionId}`);
  } catch (err) {
    console.error("Error billing voice session:", err);
  }
}

module.exports = {
  checkWalletBalance,
  deductChatSession,
  deductVoiceCall
};
