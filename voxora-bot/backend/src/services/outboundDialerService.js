/**
 * @file outboundDialerService.js
 * @description Service for fetching dynamic customer contacts from external APIs
 * and managing concurrency-controlled outbound calling campaigns via ai-sip gateway.
 */

// Helper to interpolate template placeholders like {{name}}, {{flight}}, etc.
function interpolateTemplate(template, variables) {
  if (!template) return '';
  let result = template;
  for (const [key, val] of Object.entries(variables)) {
    if (typeof val === 'string' || typeof val === 'number') {
      const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'gi');
      result = result.replace(regex, String(val));
    }
  }
  return result;
}

/**
 * Normalizes contact record from diverse API schemas
 */
function normalizeContact(raw, index) {
  if (!raw || typeof raw !== 'object') return null;

  const name =
    raw.name ||
    raw.customerName ||
    raw.passengerName ||
    raw.passenger_name ||
    raw.fullName ||
    raw.first_name ||
    `Customer #${index + 1}`;

  let phone =
    raw.phone ||
    raw.phoneNumber ||
    raw.phone_number ||
    raw.mobile ||
    raw.contact ||
    raw.tel ||
    raw.sip_endpoint ||
    '';

  // Sanitize phone number (remove spaces, hyphens)
  if (typeof phone === 'string') {
    phone = phone.replace(/[^\d+a-zA-Z_\-]/g, '').trim();
  }

  const flight =
    raw.flight ||
    raw.flightNumber ||
    raw.flight_number ||
    raw.flight_no ||
    raw.pnr ||
    '';

  const departure =
    raw.departure ||
    raw.departureTime ||
    raw.departure_time ||
    raw.time ||
    '';

  const email =
    raw.email ||
    raw.emailAddress ||
    '';

  return {
    id: raw.id || `contact-${index + 1}`,
    name,
    phone,
    flight,
    departure,
    email,
    rawVariables: raw
  };
}

/**
 * Fetches dynamic contacts list from an external REST API endpoint
 */
async function fetchContactsFromApi({ apiUrl, headers = {}, method = 'GET', body = null }) {
  if (!apiUrl) {
    throw new Error('API URL is required');
  }

  const options = {
    method: method.toUpperCase(),
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...headers
    }
  };

  if (body && (options.method === 'POST' || options.method === 'PUT')) {
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }

  const response = await fetch(apiUrl, options);
  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`API responded with HTTP ${response.status}: ${errText.slice(0, 300)}`);
  }

  const data = await response.json();

  // Find array of items in data
  let rawList = [];
  if (Array.isArray(data)) {
    rawList = data;
  } else if (data && typeof data === 'object') {
    if (Array.isArray(data.data)) rawList = data.data;
    else if (Array.isArray(data.passengers)) rawList = data.passengers;
    else if (Array.isArray(data.customers)) rawList = data.customers;
    else if (Array.isArray(data.users)) rawList = data.users;
    else if (Array.isArray(data.contacts)) rawList = data.contacts;
    else if (Array.isArray(data.items)) rawList = data.items;
    else if (Array.isArray(data.results)) rawList = data.results;
    else {
      // If object has nested array
      for (const val of Object.values(data)) {
        if (Array.isArray(val)) {
          rawList = val;
          break;
        }
      }
    }
  }

  const normalized = rawList
    .map((item, idx) => normalizeContact(item, idx))
    .filter((c) => c && c.phone);

  return {
    success: true,
    totalRaw: rawList.length,
    validContacts: normalized.length,
    contacts: normalized
  };
}

/**
 * Concurrency-controlled batch dispatcher
 */
async function dispatchVoiceCampaign({
  contacts,
  templateContent,
  concurrencyLimit = 3,
  gatewayUrl = process.env.TELEPHONY_GATEWAY_URL || 'http://localhost:5000',
  callerId = process.env.ASTERISK_CALLER_ID || '100',
  agentId
}) {
  if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
    throw new Error('No valid contacts to dial');
  }

  const results = [];
  const limit = Math.max(1, Math.min(concurrencyLimit, 20)); // Cap between 1 and 20

  console.log(`[OutboundDialer] Starting campaign for ${contacts.length} contacts with concurrency limit = ${limit}`);

  // Simple concurrency queue worker pool
  let currentIndex = 0;

  async function worker() {
    while (currentIndex < contacts.length) {
      const index = currentIndex++;
      const contact = contacts[index];
      if (!contact) break;

      const variables = {
        name: contact.name,
        phone: contact.phone,
        flight: contact.flight,
        departure: contact.departure,
        email: contact.email,
        target_agent_id: agentId || '',
        ...(contact.rawVariables || {})
      };

      const interpolatedGreeting = templateContent
        ? interpolateTemplate(templateContent, variables)
        : '';

      try {
        console.log(`[OutboundDialer] Dialing [${index + 1}/${contacts.length}] -> ${contact.name} (${contact.phone})`);

        const response = await fetch(`${gatewayUrl}/api/calls/originate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phoneNumber: contact.phone,
            callerId,
            variables,
            customGreeting: interpolatedGreeting
          })
        });

        if (response.ok) {
          const resData = await response.json();
          results.push({
            contactId: contact.id,
            name: contact.name,
            phone: contact.phone,
            status: 'DISPATCHED',
            channelId: resData.channelId || resData.channel?.id,
            timestamp: new Date().toISOString()
          });
        } else {
          const errBody = await response.text().catch(() => '');
          results.push({
            contactId: contact.id,
            name: contact.name,
            phone: contact.phone,
            status: 'FAILED',
            error: `Gateway HTTP ${response.status}: ${errBody.slice(0, 200)}`,
            timestamp: new Date().toISOString()
          });
        }
      } catch (err) {
        console.error(`[OutboundDialer] Error dialing ${contact.phone}:`, err.message);
        results.push({
          contactId: contact.id,
          name: contact.name,
          phone: contact.phone,
          status: 'ERROR',
          error: err.message,
          timestamp: new Date().toISOString()
        });
      }

      // Small pacing delay between launches
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  // Run workers in parallel up to concurrency limit
  const workers = Array.from({ length: Math.min(limit, contacts.length) }, () => worker());
  await Promise.all(workers);

  const successCount = results.filter((r) => r.status === 'DISPATCHED').length;
  const failureCount = results.length - successCount;

  return {
    total: contacts.length,
    dispatched: successCount,
    failed: failureCount,
    results
  };
}

module.exports = {
  fetchContactsFromApi,
  dispatchVoiceCampaign,
  interpolateTemplate
};
