const prisma = require('../lib/prisma');

/**
 * Sends a text or interactive message using Meta's WhatsApp Business Cloud API.
 * 
 * @param {string} to - The recipient's phone number (with country code, e.g. 919876543210).
 * @param {string} text - The text body to send.
 * @param {string} phoneId - The WhatsApp Business Phone Number ID.
 * @param {string} apiKey - The Meta Developer System User / API Token.
 * @param {string[]} [buttons] - Optional list of up to 10 buttons to send (formatted as quick-reply buttons if <= 3, list menu if > 3).
 * @returns {Promise<{success: boolean, data?: any, error?: string}>}
 */
async function sendWhatsAppMessage(to, text, phoneId, apiKey, buttons = null) {
  if (!apiKey || !phoneId) {
    console.error('[WhatsApp Helper] API key or Phone ID is missing.');
    return { success: false, error: 'Credentials missing' };
  }

  // Clean recipient phone number: only digits, no spaces/hyphens/pluses.
  const cleanTo = to.replace(/[^0-9]/g, '');

  try {
    const url = `https://graph.facebook.com/v20.0/${phoneId}/messages`;
    console.log(`[WhatsApp Helper] Dispatching message to ${cleanTo} via URL: ${url}`);
    
    let bodyPayload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: cleanTo
    };

    if (buttons && Array.isArray(buttons) && buttons.length > 0) {
      bodyPayload.type = 'interactive';
      
      if (buttons.length <= 3 && buttons.every(b => b.length <= 20)) {
        // Send as Meta Quick Reply Buttons (max 3 options, max 20 chars each)
        bodyPayload.interactive = {
          type: 'button',
          body: {
            text: text
          },
          action: {
            buttons: buttons.map((btnLabel, idx) => ({
              type: 'reply',
              reply: {
                id: `btn_${idx}_${Date.now()}`,
                title: btnLabel
              }
            }))
          }
        };
      } else {
        // Send as a Meta List Menu (max 10 options, max 24 chars each)
        const truncatedButtons = buttons.slice(0, 10).map(b => b.substring(0, 24));
        bodyPayload.interactive = {
          type: 'list',
          body: {
            text: text
          },
          action: {
            button: 'Choose Option',
            sections: [
              {
                title: 'Available Choices',
                rows: truncatedButtons.map((btnLabel, idx) => ({
                  id: `row_${idx}_${Date.now()}`,
                  title: btnLabel
                }))
              }
            ]
          }
        };
      }
    } else {
      bodyPayload.type = 'text';
      bodyPayload.text = {
        body: text
      };
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(bodyPayload)
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('[WhatsApp Helper] Meta API error:', data.error);
      return { success: false, error: data.error?.message || 'Meta API returned error status' };
    }

    console.log(`[WhatsApp Helper] Message successfully sent to ${cleanTo}. message_id: ${data.messages?.[0]?.id}`);
    return { success: true, data };
  } catch (error) {
    console.error('[WhatsApp Helper] Network or operational exception:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Checks if a session is a WhatsApp session, and if so, sends the response outbound to the customer.
 * Handles parsing JSON text and quick reply buttons formatting.
 * 
 * @param {string} sessionId - The UUID of the active chat session.
 * @param {string} content - The content of the bot/agent response.
 * @param {string} role - The role ('bot', 'agent', 'system').
 */
async function sendWhatsAppReplyIfWhatsAppSession(sessionId, content, role) {
  // Only route non-user messages to the user
  if (role === 'user') return;
  if (!content || !content.trim()) return;

  try {
    const session = await prisma.chatSession.findUnique({
      where: { id: sessionId },
      include: { agent: true }
    });

    if (!session) {
      console.warn(`[WhatsApp Helper] Chat session ${sessionId} not found.`);
      return;
    }

    if (session.channel !== 'whatsapp') {
      // Not a WhatsApp session, ignore.
      return;
    }

    if (!session.userIdentifier) {
      console.warn(`[WhatsApp Helper] Session ${sessionId} does not have a user phone number identifier.`);
      return;
    }

    let apiKey = process.env.WHATSAPP_API_KEY;
    let phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (session.agent?.createdById) {
      const config = await prisma.userWhatsappConfig.findUnique({
        where: { userId: session.agent.createdById }
      });
      if (config) {
        if (config.whatsappApiKey) apiKey = config.whatsappApiKey;
        if (config.whatsappPhoneId) phoneId = config.whatsappPhoneId;
      }
    }

    if (!apiKey || !phoneId) {
      console.warn(`[WhatsApp Helper] WhatsApp credentials are not configured for agent ${session.agent?.id} or in environment variables. Cannot route WhatsApp response.`);
      return;
    }

    // Parse button/quick reply JSON structure if returned by flow engine
    let parsedText = content;
    let buttonLabels = null;

    try {
      const trimmed = content.trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        const json = JSON.parse(trimmed);
        if (json.text) {
          parsedText = json.text;
        }
        
        let rawButtons = [];
        if (json.buttons && Array.isArray(json.buttons)) {
          rawButtons = json.buttons;
        } else if (json.replies && Array.isArray(json.replies)) {
          rawButtons = json.replies;
        }

        if (rawButtons.length > 0) {
          const labels = rawButtons.map(b => typeof b === 'string' ? b : b.label).filter(Boolean);
          // If options fit in Meta's limits (List Menu supports up to 10 choices, max 24 chars each)
          if (labels.length <= 10 && labels.every(l => l.length <= 24)) {
            buttonLabels = labels;
          } else {
            // Fallback to text bullet points only if option count > 10 or titles > 24 chars
            parsedText = parsedText + "\n\n" + labels.map(l => `• ${l}`).join("\n");
          }
        }
      }
    } catch (err) {
      // Not valid JSON, send as plain text
      parsedText = content;
    }

    console.log(`[WhatsApp Helper] Routing message for WhatsApp session ${sessionId} to ${session.userIdentifier}`);
    await sendWhatsAppMessage(session.userIdentifier, parsedText, phoneId, apiKey, buttonLabels);
  } catch (error) {
    console.error('[WhatsApp Helper] Failed to check and route WhatsApp session message:', error);
  }
}

module.exports = {
  sendWhatsAppMessage,
  sendWhatsAppReplyIfWhatsAppSession
};
