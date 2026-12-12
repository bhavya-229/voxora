const nodemailer = require('nodemailer');

const interpolateVariables = (text, variables) => {
    let result = text || '';
    if (!variables) return result;
    return result.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
        const trimmedPath = path.trim();
        const parts = trimmedPath.split('.');
        let current = variables;
        for (const part of parts) {
            if (current === null || current === undefined) return '';
            if (typeof current === 'string') {
                try {
                    current = JSON.parse(current);
                } catch (e) {
                    return '';
                }
            }
            current = current[part];
        }
        if (current === null || current === undefined) return '';
        if (typeof current === 'object') return JSON.stringify(current);
        return String(current);
    });
};

const executeEmail = async (config, variablesContext) => {
    const { emailRecipient, emailSubject, emailBody } = config;

    const to = interpolateVariables(emailRecipient, variablesContext);
    const subject = interpolateVariables(emailSubject, variablesContext);
    const text = interpolateVariables(emailBody, variablesContext);

    if (!to) {
        throw new Error("Email recipient is missing.");
    }

    const gmailUser = process.env.EMAIL_USER;
    const gmailPass = process.env.EMAIL_PASS;

    if (!gmailUser || !gmailPass) {
        throw new Error("Server email configuration is missing (EMAIL_USER or EMAIL_PASS).");
    }

    const dns = require('dns');
    const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
            user: gmailUser,
            pass: gmailPass
        },
        lookup: (hostname, options, callback) => {
            require('dns').lookup(hostname, { family: 4 }, callback);
        }
    });

    try {
        const info = await transporter.sendMail({
            from: `"LiveBot Agent" <${gmailUser}>`,
            to,
            subject,
            text
        });
        return { status: 'success', response: JSON.stringify(info) };
    } catch (error) {
        console.error("Email send failed:", error);
        throw error;
    }
};

module.exports = {
    executeEmail
};
