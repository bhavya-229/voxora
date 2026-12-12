# LiveRestro Clone Codebase Context Guide

This document maps out all key files in the repository, detailing their purpose, functions, and interaction patterns.

---

## Workspace Directory Structure

```
LiveRestro_Clone/
├── backend/            # Express Node.js & Prisma backend service
└── frontend/           # React, Vite, & Tailwind CSS frontend application
```

---

## Backend Component Architecture

### Core Configurations & Database
* **[backend/prisma/schema.prisma](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/prisma/schema.prisma)**
  - Defines the database schema for PostgreSQL including models for `User`, `Workspace`, `Agent`, `AgentFlow`, `AgentVariable`, `AgentPool`, `ChatSession`, `ChatMessage`, `AgentSnippet`, `AgentKnowledge`, `AgentMAgent`, `AgentPromptTemplate`, `AgentIntent`, `AgentIntentGroup`, and `AgentEntity`.
* **[backend/index.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/index.js)**
  - Express server entry point. Configures CORS, mounts Socket.io for live-chat streaming, registers routers, and attaches the global error handler.

### Controllers (Request Handlers)
* **[backend/src/controllers/agentController.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/controllers/agentController.js)**
  - Handles CRUD operations for agents, updating execution pipelines, and managing model confidence levels.
* **[backend/src/controllers/authController.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/controllers/authController.js)**
  - Manages registration, password hashing, JWT creation, and 2FA OTP generation and verification.
* **[backend/src/controllers/chatController.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/controllers/chatController.js)**
  - Manages chat session state and fetches messages history.
* **[backend/src/controllers/fixedFlowController.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/controllers/fixedFlowController.js)**
  - Handles CRUD operations on flow steps, groups, and nodes for the state-machine editor.

### Routes (API Endpoints)
All route files in `backend/src/routes/` mount handlers to specific REST endpoints:
* **[agents.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/routes/agents.js)**: `/api/agents` CRUD and simulator test triggers.
* **[auth.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/routes/auth.js)**: `/api/auth` login, verify, profile.
* **[chat.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/routes/chat.js)**: `/api/chat` history and sessions.
* **[llm.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/routes/llm.js)**: `/api/llm/generate` endpoint invoking Llama or Groq models.
* **[livechat.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/routes/livechat.js)**: `/api/livechat` sessions, taking over sessions, and support pools.
* **[flow.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/routes/flow.js)**: `/api/agents/:agentId/flow` for Agentic Flow graph updates.

### Engines & Services (Logic Layer)
* **[backend/src/services/agentFlowEngine.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/services/agentFlowEngine.js)**
  - Graph-based conversational LLM pipeline executor. Operates React-Flow generated JSONs, processing condition nodes, knowledge nodes, prompt templates, and entity extraction nodes.
* **[backend/src/services/fixedFlowEngine.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/services/fixedFlowEngine.js)**
  - Executes sequentially-defined chat script nodes (message inputs, forms, transfers to humans, APIs, etc.).
* **[backend/src/services/llmService.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/services/llmService.js)**
  - Centralized LLM client invoking external API endpoints (like Groq) with configurable system instructions, temperature, penalties, and JSON mode toggle.
* **[backend/src/services/qdrantService.js](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/backend/src/services/qdrantService.js)**
  - Qdrant Vector database utility. Handles document chunk insertions, embeddings generation via Ollama, and cosine-similarity semantic searches.

---

## Frontend Component Architecture

### Pages
* **[frontend/src/pages/Dashboard.jsx](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/frontend/src/pages/Dashboard.jsx)**
  - Main portal interface displaying all active bots, search, and sidebar navigation hooks.
* **[frontend/src/pages/Auth.jsx](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/frontend/src/pages/Auth.jsx)**
  - Sign-in / Sign-up multi-step UI including email check, password input, and 2FA numeric entry.
* **[frontend/src/pages/CampaignCenter.jsx](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/frontend/src/pages/CampaignCenter.jsx)**
  - Handles broadcast message templates, WhatsApp/Email marketing campaigns, and user contact syncs.
* **[frontend/src/pages/SessionHistory.jsx](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/frontend/src/pages/SessionHistory.jsx)**
  - Interactive table of customer chat logs, detailing bot performance metrics, timestamps, and full chat scripts.
* **[frontend/src/pages/LiveTerminalWorkspace.jsx](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/frontend/src/pages/LiveTerminalWorkspace.jsx)**
  - Helpdesk view. Allows support agents to takeover active bot chat sessions in real-time.
* **[frontend/src/pages/DemoPage.jsx](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/frontend/src/pages/DemoPage.jsx)**
  - Renders a floating chatbot simulator overlay on a mockup customer webpage to test live chat routing.

### Workspace Builders & Flow Designers
* **[frontend/src/AgenticFlow.jsx](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/frontend/src/AgenticFlow.jsx)**
  - Node-based LLM visual programmer (React Flow canvas) enabling custom system pipelines, conditional forks, LLM Prompt nodes, and variables manipulation.
* **[frontend/src/FixedFlow.jsx](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/frontend/src/FixedFlow.jsx)**
  - Sequential tree flow programmer enabling customer forms, bot responses, triggers, and transfer nodes.

### Shared Layout & Navigation
* **[frontend/src/App.jsx](file:///d:/MWX%20Summer%20Internship/LiveRestro_Clone/frontend/src/App.jsx)**
  - Routing layout linking Dashboard, Flow Editors, Campaign Centers, Live Chat, and Profile pages.
