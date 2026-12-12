const nodemailer = require('nodemailer');

const sendEmail = async (options) => {
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;

    // Check if email credentials are configured and not placeholder values
    const isConfigured = emailUser && emailPass && 
                         emailUser !== 'example@domain.com' && 
                         emailPass !== 'smtp_app_password' && 
                         emailUser.trim() !== '' && 
                         emailPass.trim() !== '';

    if (!isConfigured) {
        console.log('\n==================================================');
        console.log(`✉️  [MOCK EMAIL] To: ${options.email}`);
        console.log(`✉️  Subject: ${options.subject}`);
        console.log(`✉️  Message Body:\n${options.message.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()}`);
        console.log('==================================================\n');
        return;
    }

    try {
        const dns = require('dns');
        // 1. Create a transporter
        const transporter = nodemailer.createTransport({
            host: 'smtp.gmail.com',
            port: 587,
            secure: false, // false for port 587
            requireTLS: true,
            auth: {
                user: emailUser,
                pass: emailPass,
            },
            localAddress: '0.0.0.0', // Force binding to IPv4 only
            lookup: (hostname, options, callback) => {
                dns.lookup(hostname, { family: 4 }, callback);
            }
        });

        // 2. Define the email options
        const mailOptions = {
            from: `LivePOS Enterprise <${emailUser}>`,
            to: options.email,
            subject: options.subject,
            html: options.message,
        };

        // 3. Actually send the email
        await transporter.sendMail(mailOptions);
        console.log(`✉️  Email successfully sent to ${options.email}`);
    } catch (error) {
        console.error('⚠️  [sendEmail] Real email dispatch failed:', error.message);
        throw error;
    }
};

module.exports = sendEmail;