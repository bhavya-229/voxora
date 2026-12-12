const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const messages = await prisma.chatMessage.findMany({
        orderBy: { sentAt: 'desc' },
        take: 15
    });
    console.log(JSON.stringify(messages, null, 2));
}
main().catch(console.error).finally(() => prisma.$disconnect());
