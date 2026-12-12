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

const executeWebhook = async (config, variablesContext) => {
  const {
    url: rawUrl,
    method: rawMethod,
    queryParams,
    headers: customHeaders,
    authType,
    authBasicUsername,
    authBasicPassword,
    authBearerToken,
    bodyType,
    bodyJson
  } = config;

  if (!rawUrl) {
    throw new Error("Webhook URL is required");
  }

  let url = interpolateVariables(rawUrl, variablesContext);

  // 1. Process Query Parameters
  if (Array.isArray(queryParams) && queryParams.length > 0) {
    let hasProto = url.startsWith('http://') || url.startsWith('https://');
    let tempUrl = hasProto ? url : `http://${url}`;
    try {
      const urlObj = new URL(tempUrl);
      queryParams.forEach(param => {
        if (param.key && param.key.trim()) {
          const interpolatedKey = interpolateVariables(param.key.trim(), variablesContext);
          const interpolatedVal = interpolateVariables((param.value || '').trim(), variablesContext);
          urlObj.searchParams.append(interpolatedKey, interpolatedVal);
        }
      });
      url = hasProto ? urlObj.toString() : urlObj.toString().replace(/^http:\/\//, '');
    } catch(urlErr) {
      console.error("Failed to parse URL for query params:", urlErr.message);
    }
  }

  const method = (rawMethod || 'POST').toUpperCase();
  
  // 2. Process Custom Headers
  const requestHeaders = { 'Content-Type': 'application/json' };
  if (Array.isArray(customHeaders)) {
    customHeaders.forEach(header => {
      if (header.key && header.key.trim()) {
        const interpolatedKey = interpolateVariables(header.key.trim(), variablesContext);
        const interpolatedVal = interpolateVariables((header.value || '').trim(), variablesContext);
        requestHeaders[interpolatedKey] = interpolatedVal;
      }
    });
  }

  // 3. Process Authentication (Basic or Bearer)
  if (authType === 'basic') {
    const username = interpolateVariables(authBasicUsername || '', variablesContext);
    const password = interpolateVariables(authBasicPassword || '', variablesContext);
    const encoded = Buffer.from(`${username}:${password}`).toString('base64');
    requestHeaders['Authorization'] = `Basic ${encoded}`;
  } else if (authType === 'bearer') {
    const token = interpolateVariables(authBearerToken || '', variablesContext);
    requestHeaders['Authorization'] = `Bearer ${token}`;
  }

  const fetchOptions = {
    method,
    headers: requestHeaders
  };

  // 4. Process Request Body
  let requestBodyText = '';
  if (bodyType === 'json' && bodyJson && method !== 'GET') {
    requestBodyText = interpolateVariables(bodyJson, variablesContext);
    fetchOptions.body = requestBodyText;
  } else if (method !== 'GET') {
    const payloadData = { ...variablesContext };
    // Avoid logging previous logs to prevent blow-up
    delete payloadData._api_logs;
    requestBodyText = JSON.stringify(payloadData);
    fetchOptions.body = requestBodyText;
  }

  const startTime = Date.now();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  fetchOptions.signal = controller.signal;

  let response;
  try {
    response = await fetch(url, fetchOptions);
  } finally {
    clearTimeout(timeoutId);
  }

  const latency = `${Date.now() - startTime}ms`;
  const resText = await response.text();

  return {
    success: true,
    status: response.status,
    statusText: response.statusText,
    latency,
    response: resText,
    finalUrl: url,
    finalPayload: requestBodyText
  };
};

module.exports = {
  executeWebhook,
  interpolateVariables
};
