const nodemailer = require('nodemailer');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

console.log('--- SMTP Diagnostic Tool ---');
console.log('EMAIL_USER:', process.env.EMAIL_USER || '(Not defined)');
console.log('EMAIL_PASS:', process.env.EMAIL_PASS ? '********' : '(Not defined)');

const dns = require('dns');
const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
    lookup: (hostname, options, callback) => {
        dns.lookup(hostname, { family: 4 }, callback);
    }
});

const mailOptions = {
    from: `Voxora Test <${process.env.EMAIL_USER}>`,
    to: process.env.EMAIL_USER, // send to self
    subject: 'SMTP Diagnostic Test',
    text: 'If you receive this, your SMTP email config is fully working!',
};

console.log('\nAttempting to connect and send test email to self...');

// Set a timeout of 10 seconds on the nodemailer call so it doesn't hang indefinitely
const timeoutPromise = new Promise((_, reject) => 
    setTimeout(() => reject(new Error('Connection timed out after 10 seconds. Your VPS provider may be blocking SMTP port 465/587, or Google is blocking the connection.')), 10000)
);

Promise.race([
    transporter.sendMail(mailOptions),
    timeoutPromise
])
.then((info) => {
    console.log('\n✅ Success! Email sent successfully.');
    console.log('Response:', info.response);
    console.log('Message ID:', info.messageId);
})
.catch((err) => {
    console.log('\n❌ Error sending email:');
    console.error(err.message);
    console.log('\n--- Troubleshooting Tips ---');
    console.log('1. If it timed out: VPS providers (like DigitalOcean, AWS, Linode) block SMTP ports 465/587 by default. Contact support to unblock.');
    console.log('2. If Google authentication failed: Gmail requires using an "App Password" rather than your normal password. Enable 2-step verification on Google and generate an App Password.');
});
