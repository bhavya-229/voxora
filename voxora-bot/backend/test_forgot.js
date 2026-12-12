const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const sendEmail = require('./src/utils/sendEmail');

async function testForgot() {
  try {
    const email = "25mca022@nirmauni.ac.in";
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });
    console.log("User found:", user ? user.email : "Not found");
    if (!user) return;

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        otp: otp,
        otpExpiresAt: expires
      }
    });
    console.log("Updated user OTP columns successfully with:", otp);

    const clientUrl = 'http://localhost:5173';
    const resetUrl = `${clientUrl}/auth?reset_token=${otp}&email=${encodeURIComponent(email)}`;

    await sendEmail({
      email: user.email,
      subject: "Reset your Voxora Password",
      message: "Test body"
    });
    console.log("Email test sent successfully");
  } catch (err) {
    console.error("FORGOT PASS TEST CRASH:", err);
  }
}

testForgot();
