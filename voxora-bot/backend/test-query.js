require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function test() {
  const session = await prisma.chatSession.findFirst({ orderBy: { startedAt: 'desc' }, include: { messages: { orderBy: { sentAt: 'asc'} } } });
  console.log("Session Messages:", session.messages.map(m => ({ role: m.role, content: m.content })));
}
test().catch(console.error).finally(() => prisma.$disconnect());
