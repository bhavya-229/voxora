const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { analyzeEmotion } = require('../utils/voiceUtils');

const CACHE_DIR = path.join(__dirname, '..', '..', 'cache', 'tts');
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

// Endpoint to stream TTS audio
router.get('/', async (req, res) => {
  try {
    const { text, language, model, voiceId } = req.query;
    const provider = req.query.provider || 'sarvam';
    const targetLanguage = language || "en-IN";
    const sarvamKey = process.env.SARVAM_API_KEY;

    if (!text) {
        return res.status(400).send("Text is required");
    }

    const emotionParams = analyzeEmotion(text);

    // Generate MD5 hash for the cache key
    const cacheString = `${text}_${provider}_${targetLanguage}_${model}_${voiceId}_${emotionParams.pace}`;
    const cacheHash = crypto.createHash('md5').update(cacheString).digest('hex');
    const cacheFilePath = path.join(CACHE_DIR, `${cacheHash}.mp3`);

    // Check if audio is already cached on disk
    if (fs.existsSync(cacheFilePath)) {
      console.log(`[TTS Stream CACHE HIT] Streaming cached audio for hash: ${cacheHash}`);
      res.setHeader('Content-Type', 'audio/mpeg');
      const readStream = fs.createReadStream(cacheFilePath);
      readStream.pipe(res);
      return;
    }

    console.log(`[TTS Stream CACHE MISS] Generating new audio for hash: ${cacheHash}`);
    
    // Create write stream to save audio for future requests
    const writeStream = fs.createWriteStream(cacheFilePath);
    
    // Clean up cache file if streaming fails midway
    res.on('close', () => {
      if (!res.writableEnded) {
        writeStream.end();
        fs.unlink(cacheFilePath, () => {});
      }
    });

    if (provider === 'sarvam' && sarvamKey) {
      try {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Transfer-Encoding', 'chunked');

        const payload = {
          text: text,
          target_language_code: targetLanguage,
          speaker: voiceId || "shubh",
          model: model || "bulbul:v3",
          speech_sample_rate: 24000,
          pace: emotionParams.pace
        };

        const response = await fetch('https://api.sarvam.ai/text-to-speech/stream', {
          method: 'POST',
          headers: {
            'api-subscription-key': sarvamKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          throw new Error(`Sarvam Stream API returned error: ${response.status}`);
        }

        for await (const chunk of response.body) {
          res.write(chunk);
          writeStream.write(chunk);
        }
        res.end();
        writeStream.end();
        return;
      } catch (err) {
        writeStream.end();
        fs.unlink(cacheFilePath, () => {}); // Delete corrupted cache file
        console.error("Sarvam stream error:", err.message);
        if (!res.headersSent) {
            return res.status(500).send("Sarvam stream failed: " + err.message);
        } else {
            res.end();
        }
        return;
      }
    }

    return res.status(400).send("Invalid provider or missing key. Only 'sarvam' is supported for streaming currently.");
  } catch (err) {
      console.error("Stream route error:", err);
      if (!res.headersSent) {
          return res.status(500).send("Stream route error: " + err.message);
      } else {
          res.end();
      }
  }
});

module.exports = router;
