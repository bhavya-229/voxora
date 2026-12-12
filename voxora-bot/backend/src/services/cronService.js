const prisma = require('../lib/prisma');
const { deductChatSession } = require('./billingService');

/**
 * Initializes and starts background cron jobs for the application.
 */
function startCronJobs() {
  console.log(`[Cron] Initializing background tasks...`);

  // Run the session sweeper every 15 minutes
  setInterval(async () => {
    try {
      console.log(`[Cron] Running abandoned session sweeper...`);
      // Find sessions started more than 1 hour ago that are still active
      const oneHourAgo = new Date(Date.now() - 1 * 60 * 60 * 1000);

      const abandonedSessions = await prisma.chatSession.findMany({
        where: {
          startedAt: { lt: oneHourAgo },
          endedAt: null,
          status: { in: ['active_bot', 'awaiting_agent'] }
        }
      });

      if (abandonedSessions.length > 0) {
        console.log(`[Cron] Found ${abandonedSessions.length} abandoned sessions. Cleaning up...`);
        
        for (const session of abandonedSessions) {
          try {
            // Find the last message sent in this session
            const lastMessage = await prisma.chatMessage.findFirst({
              where: { sessionId: session.id },
              orderBy: { sentAt: 'desc' }
            });

            let finalEndTime = new Date(session.startedAt);
            if (lastMessage && lastMessage.sentAt) {
              finalEndTime = new Date(lastMessage.sentAt);
            }

            // Fallback: if session somehow has 0 messages, duration is 0
            const durationSeconds = Math.max(0, Math.round((finalEndTime.getTime() - new Date(session.startedAt).getTime()) / 1000));
            
            // Force deduction
            await deductChatSession(session.id, durationSeconds);
            
            // Mark as completed
            await prisma.chatSession.update({
              where: { id: session.id },
              data: {
                status: 'completed',
                endedAt: finalEndTime
              }
            });
            console.log(`[Cron] Successfully cleaned up session ${session.id} with true duration: ${durationSeconds}s`);
          } catch (err) {
            console.error(`[Cron] Error cleaning up session ${session.id}:`, err);
          }
        }
      }
    } catch (error) {
      console.error(`[Cron] Session sweeper encountered an error:`, error);
    }
  }, 15 * 60 * 1000);
}

module.exports = { startCronJobs };
