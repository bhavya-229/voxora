const prisma = require('../lib/prisma');
const sendEmail = require('./sendEmail');

async function issueAndEmailOtp(user) {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.user.update({
    where: { id: user.id },
    data: { otp, otpExpiresAt: expiresAt },
  });

  await sendEmail({
    email: user.email,
    subject: 'Your Voxora Authentication Code',
    message: `
      <h2>Voxora Enterprise Login</h2>
      <p>Your authentication code is: <strong>${otp}</strong></p>
      <p>This code is valid for 10 minutes. Do not share it with anyone.</p>
    `,
  });

  return { email: user.email };
}

async function clearOtp(userId) {
  await prisma.user.update({
    where: { id: userId },
    data: { otp: null, otpExpiresAt: null },
  });
}

module.exports = {
  issueAndEmailOtp,
  clearOtp,
};
