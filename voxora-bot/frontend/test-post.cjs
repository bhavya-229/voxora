const axios = require('axios');
async function test() {
  const sessionRes = await axios.post('http://127.0.0.1:3001/api/chat/sessions', { agent_id: 'c7a494ea-712a-4aef-94f7-a96e84527f09', channel: 'chat' });
  const sessionId = sessionRes.data.id;
  console.log("Session ID:", sessionId);
  const startRes = await axios.post(`http://127.0.0.1:3001/api/chat/sessions/${sessionId}/messages`, { role: 'user', content: 'Hello', isSilent: true });
  console.log("Bot Messages:", JSON.stringify(startRes.data.botMessages, null, 2));
}
test().catch(console.error);
