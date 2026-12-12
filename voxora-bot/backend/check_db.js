const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  console.log('Intents:', await prisma.agentIntent.findMany());
  console.log('Groups:', await prisma.agentIntentGroup.findMany());
}
main().finally(() => prisma.$disconnect());
