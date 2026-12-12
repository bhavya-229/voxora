const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const bcrypt = require('bcryptjs');

async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);
  const user = await prisma.user.update({
    where: { email: 'sumit@multiwebx.com' },
    data: {
      passwordHash,
      is2faEnabled: false,
      approvedByAdmin: true
    }
  });
  console.log("Sumit user updated successfully:", user.email);
}

main().catch(err => {
  console.error(err);
}).finally(() => {
  prisma.$disconnect();
});
