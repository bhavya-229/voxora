# Voxora

**Voxora** is an enterprise conversational AI & voice-agent platform for building, simulating, and deploying text and voice chatbots—complete with a visual flow builder, embeddable website widget, live-agent handoff console, SIP telephony gateway, mobile companion app, and super-admin portal.

---

## Key Capabilities

- **Dual-Mode Visual Flow Studio**
  - **Agentic Flow**: Interactive graph-based builder powered by `@xyflow/react` for goal-driven AI conversations.
  - **Fixed Flow**: Sequential, node-based builder supporting text, quick replies, user input validation, variables, conditional branching, JSON API webhooks, SIP call actions, and pause nodes.
- **Embeddable Chat & Voice Widget**: Shadow-DOM isolated widget (`build.min.js` / `build.style.css`) and iframe loader (`widget-loader.js`) supporting both text chat and hands-free voice interactions.
- **Live Agent Handoff (`LiveChat`)**: Queue/pool-based agent workspace with real-time Socket.IO messaging and WebRTC/SIP call handling (`sip.js`).
- **Voice & Telephony (`ai-sip`)**: Asterisk + Node.js gateway services with Docker Compose setups for real-time voice streaming and low-latency TTS/STT pipelines.
- **Super Admin Portal (`super-admin`)**: Tenant management, pricing plans, session monitoring, LLM/knowledge-base health, and 2FA-protected administration.
- **Multi-Tenant Backend (`backend`)**: Express + PostgreSQL (`Prisma` + `pg`), Qdrant vector search, Groq LLM integration, ElevenLabs TTS, Razorpay billing/wallet top-ups, and OTP/2FA authentication.

---

## Repository Structure

```text
voxora/
├── README.md
└── voxora-bot/
    ├── backend/                    # Express REST API, Socket.IO & voice WebSocket server
    ├── frontend/                   # React + Vite builder studio & embeddable widget
    ├── LiveChat/                   # Live agent support & SIP/WebRTC workspace
    ├── super-admin/                # Platform administration portal
    ├── app/                        # Flutter mobile/web client (agent_livechat)
    ├── ai-sip/                     # Asterisk & SIP gateway Docker services
    └── voicebot-latency-decrease/  # Low-latency voice streaming prototype
```

---

## Tech Stack

- **Frontend / Portals**: React, Vite, Tailwind CSS, `@xyflow/react`, Zustand, Recharts, `sip.js`, Socket.IO Client
- **Backend & AI**: Node.js, Express, PostgreSQL, Prisma, Qdrant, Groq SDK, ElevenLabs SDK, `@xenova/transformers`
- **Telephony & Mobile**: Asterisk, Docker Compose, WebRTC, Flutter
- **CI/CD**: GitHub Actions (`.github/workflows/`)

---

## Local Development Setup

### Prerequisites
- Node.js (v18+ / v22 recommended)
- PostgreSQL running locally or hosted

### 1. Backend (`voxora-bot/backend`)
```bash
cd voxora-bot/backend
npm install
# Configure .env (see .env.example for DATABASE_URL, JWT_SECRET, GROQ_API_KEY, QDRANT_URL, etc.)
npx prisma db push
npm run dev
```
The API server listens on port `3001` and the WebSocket server on port `3002` by default.

### 2. Main Frontend & Widget (`voxora-bot/frontend`)
```bash
cd voxora-bot/frontend
npm install
npm run dev          # Starts Vite dev server on port 5173
npm run build        # Production build -> dist/
npm run build:widget # Embeddable widget bundle -> dist-widget/
```

### 3. LiveChat Staff Portal (`voxora-bot/LiveChat`)
```bash
cd voxora-bot/LiveChat
npm install
npm run dev          # Starts Vite dev server on port 5174
```

### 4. Super Admin Portal (`voxora-bot/super-admin`)
```bash
cd voxora-bot/super-admin
npm install
npm run dev
```

---

## Additional Documentation

Detailed API, pipeline, and telephony documentation lives inside `voxora-bot/`:
- [voxora-bot/API_DOCUMENTATION.md](voxora-bot/API_DOCUMENTATION.md)
- [voxora-bot/FIXED_FLOW_AI_PIPELINE.md](voxora-bot/FIXED_FLOW_AI_PIPELINE.md)
- [voxora-bot/doc.md](voxora-bot/doc.md)
- [voxora-bot/ai-sip/MODULAR_INTEGRATION.md](voxora-bot/ai-sip/MODULAR_INTEGRATION.md)
