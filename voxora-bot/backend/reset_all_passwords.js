const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const bcrypt = require('bcryptjs');

async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);
  
  const users = await prisma.user.findMany({
    select: { email: true }
  });

  for (const user of users) {
    await prisma.user.update({
      where: { email: user.email },
      data: {
        passwordHash,
        is2faEnabled: false,
        approvedByAdmin: true
      }
    });
    console.log(`Reset password for: ${user.email}`);
  }
}

main().catch(err => {
  console.error(err);
}).finally(() => {
  prisma.$disconnect();
});
