const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const bcrypt = require('bcryptjs');

async function main() {
    const email = 'admin@multiwebx.com';
    const password = 'Admin@123';
    const passwordHash = await bcrypt.hash(password, 10);

    // Delete the superAdmin if they already exist
    const exists = await prisma.superAdmin.findUnique({ where: { email } });
    if (exists) {
        await prisma.superAdmin.delete({ where: { email } });
        console.log(`Deleted existing super admin: ${email}`);
    }

    // Create the fresh superAdmin
    await prisma.superAdmin.create({
        data: {
            email: email,
            passwordHash: passwordHash,
            firstName: 'Super',
            lastName: 'Admin'
        }
    });
    console.log(`Successfully created SUPER ADMIN: ${email}`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
