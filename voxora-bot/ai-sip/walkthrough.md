# Walkthrough - Telephony Connectivity & Local Offline Testing

This walkthrough documents the updates made to enable local offline SIP connectivity, resolve Docker configuration mismatches, and successfully test the  AI voice assistant using a desktop SIP softphone.

---

## 🛠️ Changes Implemented

### 1. Created Local Offline SIP Endpoint in [generate-config.js](file:///d:/MCA/MultiWebX/%20AI/_ai_sip/ai-sip/asterisk/generate-config.js)
* **Added `ai-client` Endpoints**: Defined a dedicated local auth credential and AOR (`ai-client` / `passwd123`) using **UDP** transport. This allows connection directly to the Asterisk container on the host computer without routing through the public internet.

### 2. Resolved Gateway Database & Cache Connections in [docker-compose.yml](file:///d:/MCA/MultiWebX/%20AI/_ai_sip/ai-sip/docker-compose.yml)
* **Configured Internal Services**: Added `MONGO_URI=mongodb://mongodb:27017/ai-sip` and `REDIS_URL=redis://redis:6379` to the `gateway` service environment to prevent it from crashing when trying to connect to local `127.0.0.1`.

### 3. Aligned Asterisk REST Interface (ARI) Variable Schema
* **Renamed Keys**: Swapped `ASTERISK_HOST`, `ASTERISK_PORT`, `ASTERISK_USERNAME`, and `ASTERISK_PASSWORD` values to `ARI_HOST`, `ARI_PORT`, `ARI_USERNAME`, and `ARI_PASSWORD` under the `gateway` block in `docker-compose.yml` to match the application's configuration loader schema.

### 4. Resolved Loop Fallback responses ("Can you repeat that please?")
* **Verified API Keys**: Ran automated tests demonstrating that the configured `GEMINI_API_KEY` (`AQ.Ab8RN6J...`) was invalid / returning `404 Not Found`, while the `GROQ_API_KEY` (`gsk_Kl...`) was fully authorized.
* **Uncommented Groq LLM Support**: Enabled `queryGroqLLM` in the `bhavy-chatbot` backend (`server.js`).
* **Created Intelligent LLM Gateway Router**: Adjusted the `/api/chat` route in `server.js` to dynamically fall back to Groq Llama extraction if Gemini key authentication fails, instead of dropping into the static `"Can you repeat that please?"` response loop.

---

## 📞 Configuration & Calling Guide (MicroSIP)

### 1. Account Settings
To avoid router firewalls and registration rejections, down-scale to **MicroSIP** (a lightweight Windows client). Add a new account using the following details:
* **SIP Server**: `192.168.1.11:5060` *(Your host machine's Wi-Fi network adapter IP)*
* **Domain**: `192.168.1.11:5060`
* **Username**: `ai-client`
* **Password**: `passwd123`
* **Transport**: `UDP`

### 2. Custom Port Configuration
Since Docker maps container port `5060` to the host laptop, MicroSIP’s default dynamic use of local port `5060` resulted in a conflict.
* **Resolution**: Opened MicroSIP **Settings** -> Changed the **Source Port** from `0` to **`5070`** so it releases port `5060` to Docker.

---

## 🧪 Verification Results

1. **Successful Account Status:** MicroSIP successfully authenticates with the Asterisk Docker container and displays **`Online`** in the bottom-left corner.
2. **WebSocket Handshake:** Gateway logs confirm a solid connected status to the Asterisk ARI WebSocket engine:
   ```text
   [INFO] [DATABASE] Successfully connected to MongoDB at mongodb://mongodb:27017/ai-sip
   [INFO] [DATABASE] Successfully connected to Redis at redis://redis:6379
   [INFO] [SESSION-MANAGER] Connected to Asterisk ARI WebSocket successfully
   [INFO] [API-GATEWAY]  AI Voice Gateway listening on port: 5000
   ```
3. **Audio Check:** Dials to extension `100` route correctly to `Stasis(-ai)`. The AI picks up the call and successfully plays audio back to the microphone/headset!
