const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    const result = await prisma.user.updateMany({
      data: {
        walletBalance: 1000,
      },
    });
    console.log(`Successfully updated ${result.count} users with 1000 wallet balance.`);
  } catch (error) {
    console.error('Error updating users:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
