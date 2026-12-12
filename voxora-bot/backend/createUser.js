const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const email = 'info@rylinx.com';
    const passwordHash = '$2b$10$Hpgd3NfHOLQbRmzBT7LRgOL..o8RdAHHS.5ApbuOMTvd.poCJ3rAu'; // Hash for Rylinx@199

    // Delete the user if they already exist
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
        await prisma.user.delete({ where: { email } });
        console.log(`Deleted existing user: ${email}`);
    }

    // Create the fresh user
    await prisma.user.create({
        data: {
            email: email,
            passwordHash: passwordHash,
            firstName: 'Rylinx',

            approvedByAdmin: true,
            isSubscribed: true,
            planType: 'Premium',
            role: 'USER',
            country: 'India',
            is2faEnabled: true
        }
    });
    console.log(`Successfully created NEW user: ${email}`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
