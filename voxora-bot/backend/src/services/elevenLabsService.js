const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

/**
 * Fetch all voices from ElevenLabs
 * @param {string} apiKey 
 */
async function fetchVoices(apiKey) {
  const url = 'https://api.elevenlabs.io/v1/voices';
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'xi-api-key': apiKey,
      'accept': 'application/json'
    }
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`ElevenLabs API error: ${response.status} - ${errText}`);
  }

  const data = await response.json();
  return data.voices || [];
}

/**
 * Edit name and description of a voice on ElevenLabs
 * @param {string} apiKey 
 * @param {string} voiceId 
 * @param {string} name 
 * @param {string} description 
 */
async function editVoice(apiKey, voiceId, name, description) {
  const url = `https://api.elevenlabs.io/v1/voices/${voiceId}/edit`;
  
  // Create multipart/form-data body
  // We construct boundary manually to avoid compatibility issues in Node versions
  const boundary = `----NodeElevenLabsBoundary${Math.random().toString(16).substring(2)}`;
  let bodyBuffer = Buffer.alloc(0);

  const appendField = (fieldName, fieldValue) => {
    let fieldStr = `--${boundary}\r\n`;
    fieldStr += `Content-Disposition: form-data; name="${fieldName}"\r\n\r\n`;
    fieldStr += `${fieldValue}\r\n`;
    bodyBuffer = Buffer.concat([bodyBuffer, Buffer.from(fieldStr)]);
  };

  if (name) appendField('name', name);
  if (description !== undefined) appendField('description', description);

  bodyBuffer = Buffer.concat([bodyBuffer, Buffer.from(`--${boundary}--\r\n`)]);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'accept': 'application/json'
    },
    body: bodyBuffer
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`ElevenLabs API error: ${response.status} - ${errText}`);
  }

  return await response.json();
}

/**
 * Generate voice previews from a description
 * @param {string} apiKey
 * @param {string} description
 * @param {string} text
 */
async function designVoice(apiKey, description, text) {
  const url = 'https://api.elevenlabs.io/v1/text-to-voice/design';
  
  const payload = {
    voice_description: description
  };

  // ElevenLabs design API requires text to be 100-1000 characters
  if (text && text.length >= 100) {
    payload.text = text;
  } else {
    payload.text = "This is a preview of your custom designed voice, generated programmatically to fulfill the one hundred character minimum length requirement of the API.";
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      'accept': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`ElevenLabs API error: ${response.status} - ${errText}`);
  }

  return await response.json();
}

/**
 * Save a generated voice to the library
 * @param {string} apiKey
 * @param {string} voiceName
 * @param {string} voiceDescription
 * @param {string} generatedVoiceId
 */
async function createDesignedVoice(apiKey, voiceName, voiceDescription, generatedVoiceId) {
  const url = 'https://api.elevenlabs.io/v1/text-to-voice';
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      'accept': 'application/json'
    },
    body: JSON.stringify({
      voice_name: voiceName,
      voice_description: voiceDescription,
      generated_voice_id: generatedVoiceId
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`ElevenLabs API error: ${response.status} - ${errText}`);
  }

  return await response.json();
}

module.exports = {
  fetchVoices,
  editVoice,
  designVoice,
  createDesignedVoice
};
