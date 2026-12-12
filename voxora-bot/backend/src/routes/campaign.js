const express = require('express');
const nodemailer = require('nodemailer');
const { protect } = require('../middleware/auth');
const multer = require('multer');
const xlsx = require('xlsx');
const { fetchContactsFromApi, dispatchVoiceCampaign } = require('../services/outboundDialerService');
const prisma = require('../lib/prisma');
const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });


// Helper to interpolate template variables e.g. {{name}} or {{identity}}
function interpolate(template, variables) {
  let result = template;
  for (const [key, val] of Object.entries(variables)) {
    const placeholder = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'gi');
    result = result.replace(placeholder, val || '');
  }
  return result;
}

/**
 * POST /api/campaign/send
 * Secures campaign dispatch through session check
 */
router.post('/send', protect, async (req, res, next) => {
  const { campaignId, campaignName, type, templateContent, config } = req.body;

  if (!type || !templateContent || !campaignId) {
    return res.status(400).json({ success: false, error: 'Missing type, templateContent, or campaignId.' });
  }

  // Load the campaign to check targetGroup
  let targetGroup = null;
  try {
    const campaign = await prisma.marketingCampaign.findFirst({
      where: { id: campaignId, userId: req.user.id }
    });
    if (campaign) {
      targetGroup = campaign.targetGroup;
    }
  } catch (err) {
    console.error("Failed to load campaign target group:", err);
  }

  // Load user contacts from database
  let contacts = [];
  try {
    let queryConditions = { userId: req.user.id };
    if (targetGroup && targetGroup !== 'All') {
      queryConditions.group = targetGroup;
    }
    contacts = await prisma.marketingContact.findMany({
      where: queryConditions
    });
  } catch (dbErr) {
    return res.status(500).json({ success: false, error: 'Failed to load contacts from database' });
  }

  // Filter contacts based on campaign type (WhatsApp has phone, Gmail has email)
  let recipients = [];
  if (type === 'WhatsApp') {
    recipients = contacts.filter(c => c.phone && c.phone.trim().length > 0);
  } else if (type === 'Gmail') {
    recipients = contacts.filter(c => c.email && c.email.trim().length > 0);
  }

  if (recipients.length === 0) {
    return res.status(400).json({
      success: false,
      error: `No configured contacts matching routing context for ${type} in target group "${targetGroup || 'All'}". WhatsApp requires phone numbers, and Gmail requires emails.`
    });
  }

  const results = [];
  let successCount = 0;
  let failureCount = 0;

  if (type === 'Gmail') {
    // Determine credentials: use provided config from UI if available, otherwise fall back to environment variables
    const gmailUser = config?.gmailUser || process.env.EMAIL_USER;
    let gmailPass = config?.gmailPass || process.env.EMAIL_PASS;

    if (config?.gmailVaultKeyId) {
      try {
        const dbKey = await prisma.apiKey.findFirst({
          where: { id: config.gmailVaultKeyId, userId: req.user.id }
        });
        if (dbKey) {
          gmailPass = dbKey.value;
        }
      } catch (err) {
        console.error("Failed to load Gmail App Password from vault:", err);
      }
    }

    if (!gmailUser || !gmailPass) {
      return res.status(400).json({
        success: false,
        error: 'Gmail credentials not configured. Please supply an App Password.'
      });
    }

    try {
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
          dns.lookup(hostname, { family: 4 }, callback);
        }
      });

      // Send emails in the background (asynchronously) to prevent 504 Gateway Timeout
      (async () => {
        let bgSuccessCount = 0;
        for (const recipient of recipients) {
          const email = recipient.email;
          if (!email) {
            await prisma.marketingCampaignLog.create({
              data: {
                campaignId,
                recipient: recipient.name || 'Unknown',
                status: 'FAILED',
                error: 'No email address provided'
              }
            });
            continue;
          }

          try {
            await transporter.sendMail({
              from: `"LivePOS Campaigns" <${gmailUser}>`,
              to: email,
              subject: campaignName || 'LivePOS Enterprise Alert',
              html: templateContent
            });
            await prisma.marketingCampaignLog.create({
              data: {
                campaignId,
                recipient: email,
                status: 'SUCCESS'
              }
            });
            bgSuccessCount++;
          } catch (mailError) {
            await prisma.marketingCampaignLog.create({
              data: {
                campaignId,
                recipient: email,
                status: 'FAILED',
                error: mailError.message
              }
            });
          }
        }

        // Update campaign status and sent count in database
        try {
          const campaign = await prisma.marketingCampaign.findFirst({
            where: { id: campaignId }
          });
          if (campaign) {
            await prisma.marketingCampaign.update({
              where: { id: campaignId },
              data: {
                status: 'Active',
                sent: (campaign.sent || 0) + bgSuccessCount
              }
            });
          }
        } catch (dbErr) {
          console.error("Failed to update campaign status in background:", dbErr);
        }
      })().catch(err => console.error("Background email campaign execution failed:", err));

      // Return immediate success to frontend to avoid HTTP timeout
      return res.json({
        success: true,
        campaignId,
        successCount: recipients.length,
        failureCount: 0,
        results: recipients.map(r => ({ recipient: r.email || r.name || 'Unknown', status: 'success' }))
      });

    } catch (transporterError) {
      return res.status(500).json({ success: false, error: `Failed to construct mail transport: ${transporterError.message}` });
    }

  } else if (type === 'WhatsApp') {
    // WhatsApp configuration endpoint setup
    let apiKey = config?.whatsappApiKey || process.env.WHATSAPP_API_KEY;
    const phoneId = config?.whatsappPhoneId || process.env.WHATSAPP_PHONE_NUMBER_ID || 'sandbox';

    if (config?.whatsappVaultKeyId) {
      try {
        const dbKey = await prisma.apiKey.findFirst({
          where: { id: config.whatsappVaultKeyId, userId: req.user.id }
        });
        if (dbKey) {
          apiKey = dbKey.value;
        }
      } catch (err) {
        console.error("Failed to load WhatsApp API Token from vault:", err);
      }
    }

    if (!apiKey) {
      return res.status(400).json({
        success: false,
        error: 'WhatsApp API Key missing. Please provide your API Key.'
      });
    }

    // Send WhatsApp messages in the background (asynchronously) to prevent 504 Gateway Timeout
    (async () => {
      let bgSuccessCount = 0;
      for (const recipient of recipients) {
        const phone = recipient.phone; // phone number e.g. +919876543210
        if (!phone) {
          await prisma.marketingCampaignLog.create({
            data: {
              campaignId,
              recipient: recipient.name || 'Unknown',
              status: 'FAILED',
              error: 'No phone number identity provided'
            }
          });
          continue;
        }

        try {
          const response = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              recipient_type: "individual",
              to: phone.replace(/[^0-9+]/g, ''), // Clean phone formatting
              type: "text",
              text: {
                body: templateContent
              }
            })
          });

          const data = await response.json();
          
          if (response.ok) {
            await prisma.marketingCampaignLog.create({
              data: {
                campaignId,
                recipient: phone,
                status: 'SUCCESS'
              }
            });
            bgSuccessCount++;
          } else {
            const errMsg = data.error?.message || 'API request failed';
            await prisma.marketingCampaignLog.create({
              data: {
                campaignId,
                recipient: phone,
                status: 'FAILED',
                error: errMsg
              }
            });
          }
        } catch (waError) {
          await prisma.marketingCampaignLog.create({
            data: {
              campaignId,
              recipient: phone,
              status: 'FAILED',
              error: waError.message
            }
          });
        }
      }

      // Update campaign status and sent count in database
      try {
        const campaign = await prisma.marketingCampaign.findFirst({
          where: { id: campaignId }
        });
        if (campaign) {
          await prisma.marketingCampaign.update({
            where: { id: campaignId },
            data: {
              status: 'Active',
              sent: (campaign.sent || 0) + bgSuccessCount
            }
          });
        }
      } catch (dbErr) {
        console.error("Failed to update campaign status in background:", dbErr);
      }
    })().catch(err => console.error("Background WhatsApp campaign execution failed:", err));

    // Return immediate success to frontend to avoid HTTP timeout
    return res.json({
      success: true,
      campaignId,
      successCount: recipients.length,
      failureCount: 0,
      results: recipients.map(r => ({ recipient: r.phone || r.name || 'Unknown', status: 'success' }))
    });
  } else {
    return res.status(400).json({ success: false, error: `Unsupported campaign type: ${type}` });
  }

  res.json({
    success: true,
    campaignId,
    successCount,
    failureCount,
    results
  });
});



// ── TEMPLATES DB PERSISTENCE ──
router.get('/templates', protect, async (req, res, next) => {
  try {
    let templates = await prisma.marketingTemplate.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'asc' }
    });
    if (templates.length === 0) {
      const defaults = [
        { name: "System Authentication OTP", channel: "WhatsApp", target: "Auth Sync", content: "Your Voxora security token is: {{otp_code}}. Valid for 5 minutes. Do not share.", userId: req.user.id },
        { name: "Order Confirmation Dispatch", channel: "WhatsApp", target: "Transaction Ops", content: "Success! Order {{order_id}} confirmed. Total: {{amount}}. Receipt generated.", userId: req.user.id },
        { name: "Enterprise Welcome Sequence", channel: "Gmail", target: "Lifecycle Track", content: `<!DOCTYPE html>\n<html>\n<head>\n  <style>\n    body { font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 20px; }\n    .card { background: #ffffff; padding: 40px; border-radius: 16px; border: 1px solid #e5e7eb; max-width: 600px; margin: 0 auto; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }\n    .header { font-size: 22px; font-weight: 800; color: #111827; margin-bottom: 16px; }\n    .btn { background: #714B67; color: #ffffff !important; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; display: inline-block; margin-top: 20px; }\n  </style>\n</head>\n<body>\n  <div class="card">\n    <div class="header">Welcome to Voxora, {{name}}! 🍕</div>\n    <p>Your developer sandbox instance has been fully provisioned and is ready for integration tests.</p>\n    <a href="https://voxora.io/console" class="btn">Launch Developer Sandbox</a>\n  </div>\n</body>\n</html>`, userId: req.user.id }
      ];
      await prisma.marketingTemplate.createMany({ data: defaults });
      templates = await prisma.marketingTemplate.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'asc' }
      });
    }
    res.json(templates);
  } catch (err) {
    next(err);
  }
});

router.post('/templates', protect, async (req, res, next) => {
  try {
    const { name, channel, target, content } = req.body;
    const created = await prisma.marketingTemplate.create({
      data: {
        name,
        channel,
        target,
        content,
        userId: req.user.id
      }
    });
    return res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/templates/:id', protect, async (req, res, next) => {
  try {
    const { name, channel, target, content } = req.body;
    await prisma.marketingTemplate.updateMany({
      where: { id: req.params.id, userId: req.user.id },
      data: {
        name,
        channel,
        target,
        content
      }
    });
    const val = await prisma.marketingTemplate.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });
    res.json(val);
  } catch (err) {
    next(err);
  }
});

router.delete('/templates/:id', protect, async (req, res, next) => {
  try {
    await prisma.marketingTemplate.deleteMany({
      where: { id: req.params.id, userId: req.user.id }
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// ── CAMPAIGNS DB PERSISTENCE ──
router.get('/list', protect, async (req, res, next) => {
  try {
    let campaigns = await prisma.marketingCampaign.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' }
    });
    if (campaigns.length === 0) {
      const defaults = [
        { name: "Transactional OTP Core Delivery", type: "WhatsApp", templateName: "System Authentication OTP", targetGroup: "All", status: "Active", sent: 120, userId: req.user.id },
        { name: "Post-Purchase Lifecycle Sync", type: "Gmail", templateName: "Enterprise Welcome Sequence", targetGroup: "All", status: "Draft", sent: 0, userId: req.user.id }
      ];
      await prisma.marketingCampaign.createMany({ data: defaults });
      campaigns = await prisma.marketingCampaign.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' }
      });
    }
    const formatted = campaigns.map(c => ({
      ...c,
      template: c.templateName,
      targetGroup: c.targetGroup
    }));
    res.json(formatted);
  } catch (err) {
    next(err);
  }
});

router.post('/list', protect, async (req, res, next) => {
  try {
    const { name, type, template, targetGroup } = req.body;
    const created = await prisma.marketingCampaign.create({
      data: {
        name,
        type,
        templateName: template,
        targetGroup: targetGroup || 'All',
        status: "Draft",
        sent: 0,
        userId: req.user.id
      }
    });
    return res.status(201).json({
      ...created,
      template: created.templateName,
      targetGroup: created.targetGroup
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/list/:id', protect, async (req, res, next) => {
  try {
    const { status, sent, name, type, template, targetGroup } = req.body;
    const updateData = {};
    if (status !== undefined) updateData.status = status;
    if (sent !== undefined) updateData.sent = sent;
    if (name !== undefined) updateData.name = name;
    if (type !== undefined) updateData.type = type;
    if (template !== undefined) updateData.templateName = template;
    if (targetGroup !== undefined) updateData.targetGroup = targetGroup;

    await prisma.marketingCampaign.updateMany({
      where: { id: req.params.id, userId: req.user.id },
      data: updateData
    });
    const updated = await prisma.marketingCampaign.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });
    res.json({
      ...updated,
      template: updated.templateName,
      targetGroup: updated.targetGroup
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/list/:id', protect, async (req, res, next) => {
  try {
    await prisma.marketingCampaign.deleteMany({
      where: { id: req.params.id, userId: req.user.id }
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// ── CONTACTS PIPELINE ENDPOINTS ──
router.get('/contacts/export', protect, async (req, res, next) => {
  try {
    const contacts = await prisma.marketingContact.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' }
    });

    const data = contacts.map(c => ({
      ID: c.id,
      Name: c.name,
      Phone: c.phone || '',
      Email: c.email || '',
      Group: c.group || '',
      Status: c.status || 'Active',
      CreatedAt: c.createdAt
    }));

    const worksheet = xlsx.utils.json_to_sheet(data);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, 'Contacts');

    const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=contacts.xlsx');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

router.get('/contacts', protect, async (req, res, next) => {
  try {
    const contacts = await prisma.marketingContact.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' }
    });
    res.json(contacts);
  } catch (err) {
    next(err);
  }
});

router.post('/contacts', protect, async (req, res, next) => {
  try {
    const { name, phone, email, group } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, error: 'Name is required' });
    }
    const contact = await prisma.marketingContact.create({
      data: {
        name,
        phone: phone || null,
        email: email || null,
        group: group || null,
        userId: req.user.id
      }
    });
    return res.status(201).json(contact);
  } catch (err) {
    next(err);
  }
});

router.post('/contacts/import', protect, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows = xlsx.utils.sheet_to_json(sheet);

    const importedContacts = [];
    for (const row of rows) {
      const nameKey = Object.keys(row).find(k => k.toLowerCase() === 'name');
      const phoneKey = Object.keys(row).find(k => k.toLowerCase() === 'phone' || k.toLowerCase() === 'number' || k.toLowerCase() === 'phone number' || k.toLowerCase() === 'mobile');
      const emailKey = Object.keys(row).find(k => k.toLowerCase() === 'email' || k.toLowerCase() === 'email address');
      const groupKey = Object.keys(row).find(k => k.toLowerCase() === 'group' || k.toLowerCase() === 'tag');

      const name = nameKey ? String(row[nameKey]).trim() : '';
      const phone = phoneKey ? String(row[phoneKey]).trim() : null;
      const email = emailKey ? String(row[emailKey]).trim() : null;
      const group = groupKey ? String(row[groupKey]).trim() : null;

      if (name) {
        importedContacts.push({
          name,
          phone,
          email,
          group,
          userId: req.user.id
        });
      }
    }

    if (importedContacts.length === 0) {
      return res.status(400).json({ success: false, error: 'No valid contacts found in the file. Ensure you have a column named "name".' });
    }

    await prisma.marketingContact.createMany({
      data: importedContacts
    });

    res.json({ success: true, count: importedContacts.length });
  } catch (err) {
    next(err);
  }
});

router.put('/contacts/:id', protect, async (req, res, next) => {
  try {
    const { name, phone, email, group } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, error: 'Name is required' });
    }
    await prisma.marketingContact.updateMany({
      where: { id: req.params.id, userId: req.user.id },
      data: {
        name,
        phone: phone || null,
        email: email || null,
        group: group || null
      }
    });
    const updated = await prisma.marketingContact.findFirst({
      where: { id: req.params.id, userId: req.user.id }
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/contacts/:id', protect, async (req, res, next) => {
  try {
    await prisma.marketingContact.deleteMany({
      where: { id: req.params.id, userId: req.user.id }
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.get('/list/:id/logs', protect, async (req, res, next) => {
  try {
    const logs = await prisma.marketingCampaignLog.findMany({
      where: {
        campaignId: req.params.id,
        campaign: { userId: req.user.id }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(logs);
  } catch (err) {
    next(err);
  }
});

// Mock passengers endpoint for testing dynamic API voice campaigns
router.get('/mock-flight-passengers', (req, res) => {
  res.json({
    status: 'success',
    flight_date: 'Tomorrow',
    total_count: 5,
    passengers: [
      { id: 'FL-101', name: 'Rahul Sharma', phone: '100', flight: 'AI-202', departure: '10:30 AM', gate: 'G-12', seat: '14A' },
      { id: 'FL-102', name: 'Priya Patel', phone: '101', flight: '6E-505', departure: '01:15 PM', gate: 'T-2', seat: '22C' },
      { id: 'FL-103', name: 'Amit Verma', phone: '102', flight: 'UK-818', departure: '04:45 PM', gate: 'A-4', seat: '03B' },
      { id: 'FL-104', name: 'Sneha Gupta', phone: '103', flight: 'SG-301', departure: '07:20 PM', gate: 'B-7', seat: '18F' },
      { id: 'FL-105', name: 'Vikram Malhotra', phone: '104', flight: 'AI-101', departure: '09:00 PM', gate: 'C-1', seat: '01A' }
    ]
  });
});

// Test/Preview contacts from dynamic external REST API
router.post('/test-api-fetch', protect, async (req, res, next) => {
  try {
    const { apiUrl, headers, method, body } = req.body;
    if (!apiUrl) {
      return res.status(400).json({ success: false, error: 'API URL is required' });
    }
    const result = await fetchContactsFromApi({ apiUrl, headers, method, body });
    res.json(result);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Trigger dynamic API-driven voice campaign with Asterisk/ai-sip
router.post('/voice-api-send', protect, async (req, res, next) => {
  try {
    const {
      campaignName,
      apiUrl,
      headers,
      templateContent,
      concurrencyLimit,
      gatewayUrl,
      callerId,
      agentId
    } = req.body;

    if (!apiUrl) {
      return res.status(400).json({ success: false, error: 'API URL is required' });
    }

    // 1. Fetch dynamic contacts from specified API
    const apiData = await fetchContactsFromApi({ apiUrl, headers });
    if (!apiData.contacts || apiData.contacts.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No valid contacts with phone numbers found in API response'
      });
    }

    // 2. Create campaign entry in DB
    let campaign = null;
    try {
      campaign = await prisma.marketingCampaign.create({
        data: {
          name: campaignName || `Voice API Campaign - ${new Date().toLocaleDateString()}`,
          type: 'Voice',
          status: 'Active',
          targetGroup: 'Dynamic API',
          sent: 0,
          userId: req.user.id
        }
      });
    } catch (e) {
      console.warn('Could not persist campaign record:', e.message);
    }

    // 3. Dispatch calls via outboundDialerService
    const dispatchResult = await dispatchVoiceCampaign({
      contacts: apiData.contacts,
      templateContent:
        templateContent ||
        'Hello {{name}}! Wishing you a very pleasant journey on flight {{flight}} departing at {{departure}}. Feel free to ask any questions!',
      concurrencyLimit: concurrencyLimit ? parseInt(concurrencyLimit, 10) : 3,
      gatewayUrl: gatewayUrl || process.env.TELEPHONY_GATEWAY_URL || 'http://localhost:5000',
      callerId: callerId || '100'
    });

    // 4. Record logs in DB if campaign was created
    if (campaign) {
      try {
        for (const r of dispatchResult.results) {
          await prisma.marketingCampaignLog.create({
            data: {
              campaignId: campaign.id,
              recipient: `${r.name} (${r.phone})`,
              status: r.status === 'DISPATCHED' ? 'SUCCESS' : 'FAILED',
              error: r.error || null
            }
          });
        }

        await prisma.marketingCampaign.update({
          where: { id: campaign.id },
          data: {
            sent: dispatchResult.dispatched,
            status: 'Completed'
          }
        });
      } catch (logErr) {
        console.warn('Failed logging campaign results to DB:', logErr.message);
      }
    }

    res.json({
      success: true,
      campaignId: campaign?.id,
      totalFetched: apiData.validContacts,
      dispatched: dispatchResult.dispatched,
      failed: dispatchResult.failed,
      results: dispatchResult.results
    });
  } catch (err) {
    console.error('Voice API campaign error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

