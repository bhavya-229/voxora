# Modular AI Voice-Chatbot Integration

This integration provides a modular, pluggable architecture to connect either the ** AI Chatbot** or the **Bhavy AI Chatbot** to a shared Asterisk/SIP telephony deployment. 

It accomplishes this via an isolated **AI Module Router / Adapter Layer** that sits between the Gateway and the individual Chatbot backends. 

Both AI modules remain completely separate and runnable, and neither the existing frontends nor the core backend business logic have been altered.

---

## Architecture Diagram

```mermaid
graph TD
    Linphone[Linphone / SIP Client]
    Asterisk[Shared Asterisk Server]
    Gateway[ Voice Gateway]
    Router[AI Module Router / Adapter Layer]
    Adapter[ Module Adapter]
    BhavyAdapter[Bhavy Module Adapter]
    Chatbot[ Chatbot Service]
    BhavyChatbot[Bhavy Chatbot Service]

    Linphone -->|SIP / RTP| Asterisk
    Asterisk -->|ARI / RTP| Gateway
    Gateway -->|HTTP POST /api/chat| Router
    Router -->|ACTIVE_AI_MODULE| Adapter
    Router -->|ACTIVE_AI_MODULE| BhavyAdapter
    Adapter -->|SSE Proxy| Chatbot
    BhavyAdapter -->|JSON to SSE Translation| BhavyChatbot
```

---

## Configuration Variables

Copy the configuration parameters to your active `.env` file (or set them directly in the environment). A safe example template is provided in [.env.modular.example](file:///d://Acedemic/Projects/%20AI/_ai_sip/ai-sip/.env.modular.example).

### 1. Active Chatbot Selector
Specify which AI chatbot module to load:
```env
ACTIVE_AI_MODULE=   # Options: "" or "bhavy"
```

### 2. Shared Telephony Configurations
Provide the connection details of the shared Asterisk server:
```env
ASTERISK_SERVER_IP=192.168.1.100
ASTERISK_SERVER_PORT=8088
```

### 3. Module URLs
Internal URLs pointing to the respective chatbot containers:
```env
_MODULE_URL=http://chatbot:5005
BHAVY_MODULE_URL=http://bhavy-chatbot:5001
```

---

## How to Switch Modules

To switch the active chatbot module, you only need to change the configuration in your environment:

### Switch to  Chatbot
Set the environment variables:
```env
ACTIVE_AI_MODULE=
ASTERISK_SERVER_IP=192.168.1.100
ASTERISK_SERVER_PORT=8088
```

### Switch to Bhavy Chatbot
Set the environment variables:
```env
ACTIVE_AI_MODULE=bhavy
ASTERISK_SERVER_IP=192.168.1.100
ASTERISK_SERVER_PORT=8088
```

*No code edits, frontend changes, route changes, or database migrations are required.*

---

## Startup and Running Commands

To launch the entire platform with the modular integration, use the primary `docker-compose.yml` along with our modular override `docker-compose.modular.yml`:

### Start the Platform
```bash
docker compose -f docker-compose.yml -f docker-compose.modular.yml up --build -d
```

### Stop the Platform
```bash
docker compose -f docker-compose.yml -f docker-compose.modular.yml down
```

---

## Verification Steps

### 1. Automated Mock Tests
Ensure that the adapter translation contract and validator are functional:
```bash
node smoke_test.js
```

### 2. Verify Router Diagnostics & Health Status
The router exposes a `/api/health` diagnostics endpoint. You can request this to verify the connectivity state of Asterisk and the active module:
```bash
curl http://localhost:5006/api/health
```

**Expected Healthy Response:**
```json
{
  "status": "healthy",
  "timestamp": "2026-07-16T14:40:00.000Z",
  "active_module": "",
  "asterisk_config": {
    "ip": "asterisk",
    "port": "8088",
    "reachable": true
  },
  "chatbot_service": {
    "url": "http://chatbot:5005",
    "reachable": true
  }
}
```

If the active module or Asterisk server is down, this endpoint will return `503 Service Unavailable` with details on which component is unreachable.
