require('dotenv').config();

async function getVoices() {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const res = await fetch('https://api.elevenlabs.io/v1/voices', {
    headers: { 'xi-api-key': apiKey }
  });
  const data = await res.json();
  if (data.voices) {
    const freeVoices = data.voices.filter(v => v.category === 'premade');
    console.log("Available premade voices for free users:");
    freeVoices.slice(0, 5).forEach(v => {
      console.log(`- ${v.name}: ${v.voice_id}`);
    });
  } else {
    console.log("Error fetching voices:", data);
  }
}

getVoices();
