const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('=== USERS ===');
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      role: true,
      approvedByAdmin: true,
      firstName: true,
      lastName: true,
      businessName: true,
      createdAt: true
    }
  });
  console.log(JSON.stringify(users, null, 2));

  console.log('=== SUPER ADMINS ===');
  const superAdmins = await prisma.superAdmin.findMany();
  console.log(JSON.stringify(superAdmins, null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
