const fetch = require('node-fetch');
async function generate(req, res) {
  const { prompt, userMessage, temperature, maxTokens, model } = req.body;
  const fullPrompt = `${prompt}\n\nUser: ${userMessage}\nAssistant:`;
  const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
  const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: model || 'llama3.2:3b',
      prompt: fullPrompt,
      stream: false,
      options: { temperature, num_predict: maxTokens }
    })
  });
  const data = await response.json();
  res.json({ response: data.response.trim() });

  
}