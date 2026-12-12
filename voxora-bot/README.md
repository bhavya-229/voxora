# 🤖 LivePOS Enterprise Agentic Matrix (V2.0)

LivePOS is an enterprise-grade B2B platform designed to deploy visually constructed conversational architectures. The platform allows organizations to design, simulate, and deploy AI agents using two distinct runtime pipelines: Fixed Flow Studio (sequential, node-based messaging) and Agentic Flow Studio (dynamic, multi-variant React Flow graph execution).

---

## ✨ Key Features & Capabilities

### 1. Dual-Mode Builder Engine
- **Agentic Flow Studio**: A fully interactive, drag-and-drop visual canvas powered by `@xyflow/react` for complex, non-linear AI pathways.
- **Fixed Flow Studio**: A directory-based, sequential routing builder for strict, predictable conversational pipelines.

### 2. Advanced Component Node Library
- **Conversational**: Text & Quick Reply nodes with dynamic variable injection and button-based routing.
- **Data Capture**: User Input nodes with built-in validation (email, phone, credit card) and custom Regex memory stored in local state.
- **Rich Media**: Image upload/URL fetching and horizontal-scroll Gallery cards featuring a full-screen Lightbox UI.
- **Logic & Computation**: Variable nodes for dynamic math evaluation (e.g., price * days) and If/Else nodes for complex conditional branching.
- **System Integrations**: JSON API nodes (Mock and Real execution modes) and Call Action nodes (Telecom SIP transfers & Hangups).
- **UX Enhancements**: Pause nodes with animated, customizable "typing..." indicators.

### 3. Live Simulator Kernel
- **Real-Time Preview**: A built-in chatbot interface to instantly test canvas logic without deploying.
- **Synchronous Memory**: Utilizes strict `useRef` handling to prevent UI/Database race conditions during rapid message simulation.
- **Session Tracking**: Native history view to browse, review, and reload past simulated database conversations.

### 4. Enterprise Security & Authentication
- **Strict Corporate Isolation**: Registration automatically blocks common free mail providers (`@gmail.com`, `@yahoo.com`), enforcing B2B ecosystem alignment.
- **Backend Structural Validation**: Enforces exact 10-digit mobile configurations, Indian GST formatting rules, and strict password complexity.
- **2FA Security Matrix**: Upgraded login flow requiring a secure, email-based 6-digit OTP challenge (via Nodemailer & Google App Passwords) before issuing JWT session tokens.

### 5. Robust Database Layer (PostgreSQL)
- **Raw SQL Optimization**: Transitioned from Prisma ORM to raw PostgreSQL (`pg` pool) for superior execution speed, lowered transaction overhead, and strict relational integrity (`workspace_id`, `created_by`).
- **Real-time Sync**: REST APIs securely handle folder/flow creation, variant deletion, and inline directory renaming.
- **Conversational Logging**: Fully architected `chat_sessions` and `chat_messages` tables for persistent agent memory.

### 6. High-Performance State Management
- **Zustand Store**: Centralized canvas state, tracking nodes, edges, active variables, and dynamic context.
- **Local Storage Persistence**: Automatically caches custom Regex rules, system variables, and active session IDs so developers never lose their workspace state on refresh.

---

## 🚀 Recent Implementations & Security Patches (v2.1)

### 1. UI & Voice Experience
- **Widget Offboarding**: Implemented prominent **"End Chat / End Call"** red buttons across all widget interfaces (`DemoPage`, `SimulatorWidget`, `EmbeddableWidget`) to guide users and enforce strict session teardowns.
- **Voice State Hard-Resets**: Fixed a persistent UI bug where the user's microphone would remain active after a session concluded, forcing the voice components to gracefully clean up their audio bindings.
- **Live Agent Voice Handoffs**: Refactored the `voiceSocketController` locking mechanisms to ensure the AI's Speech-To-Text transcripts are correctly routed to the agent dashboard *before* the voice engine locks out the bot.

### 2. Billing Integrity & Concurrency
- **Unload Detection (`sendBeacon`)**: Integrated `navigator.sendBeacon` into the frontend to instantly capture session closures if users abruptly refresh or close their browser tab, preventing severe billing leaks.
- **Atomic Wallet Deductions**: Rewrote the `billingService` wallet update logic to use Prisma's atomic `decrement` operator, completely eliminating a time-of-check to time-of-use (TOCTOU) race condition during simultaneous call closures.
- **Auto-Billing on Flow Completion**: Synchronized both the `agentFlowEngine` and `fixedFlowEngine` to instantly trigger `deductChatSession` when a chat flow reaches its logical end, even if executing asynchronously in the background.
- **Zombie Session Pruning**: Optimized the database background cron job to sweep orphaned or idle sessions every **1 hour** instead of 2 hours.
- **Tiered Voice Pricing**: Implemented strict 1-minute interval window logic for voice call deductions (e.g., fractional billing limits tailored per minute thresholds).

### 3. Engine Security & Architecture
- **Network Bindings**: Configured the Express backend to bind securely to `0.0.0.0` (LAN/WAN) rather than `127.0.0.1`, enabling cross-device mobile simulator testing on internal networks.
- **Super Admin Provisioning**: Seeded secure Super Admin credentials into the `users` table for platform-wide metrics management.
- **Public API Data Leak Patched**: Removed insecure `findFirst` fallbacks in `widgetPublicController` and `chatController`. Invalid agent UUIDs now correctly throw `404 Not Found` or `400 Bad Request` instead of leaking the platform's most recently created bot workflows to unauthenticated visitors.
- **Infinite Loop Circuit Breakers**: Discovered and patched a critical vulnerability in `fixedFlowEngine` by adding a strict `executionCycles` limit (max 200) to prevent poorly designed flowchart loops from freezing the Node.js main thread.
- **Agentic Logic Resiliency**: Repaired a background routing bug in `agentFlowEngine` where `logicNode` evaluations were incorrectly bypassed following API Webhook calls. Also secured the LLM multi-variable JSON extraction step against conversational padding using robust regex fallbacks.

---

## 📂 Project Architecture Overview

```
LiveBot/
├── backend/                  # Express.js REST API & Prisma/PostgreSQL client
│   ├── prisma/               # Database schemas & migrations
│   │   └── schema.prisma     # Relational database design
│   ├── src/
│   │   ├── config/           # Environment and App configs
│   │   ├── controllers/      # Route controllers (Auth, Agents, Chat, FixedFlow, LLM, Widget)
│   │   ├── lib/              # Singletons (e.g. Prisma client instance)
│   │   ├── middleware/       # Express middlewares (Auth guards, error handling)
│   │   ├── routes/           # Routing layers matching API endpoints
│   │   └── utils/            # Shared helper utilities (e.g. agent ownership checkers)
│   ├── index.js              # Backend entrypoint (CORS, Parsers, Express server listener)
│   ├── seed.js               # Database resetting and mock admin seeding script
│   └── package.json          # Node dependencies & backend launch scripts
│
├── frontend/                 # React, Vite, & Tailwind CSS App
│   ├── src/
│   │   ├── components/       # UI Components (Embeddable Widget, simulators, node elements)
│   │   ├── hooks/            # Custom React hooks
│   │   ├── pages/            # View pages (Auth screens, dashboard, builders, demo playground)
│   │   ├── store/            # State management configurations
│   │   ├── utils/            # API clients and routing configuration
│   │   ├── FixedFlow.jsx     # Visual flowchart visual editor using @xyflow/react
│   │   ├── AgenticFlow.jsx   # Alternative prompt-oriented canvas builder
│   │   └── widget-entry.jsx  # Separate build script targeting client iframe deployments
│   ├── vite.config.js        # Vite config for main dashboard application
│   ├── vite.widget.config.js # Config specifically compiling the embeddable chat widget script
│   └── package.json          # Frontend packages and script pipelines
```

---

## 🛠️ Step-by-Step Local Setup Guide

Follow the instructions below to configure the backend and frontend microservices on your local development machine.

### 🔌 Prerequisites
- **Node.js** (v18+ recommended)
- **npm** or **yarn** package manager
- **PostgreSQL** instance running locally or hosted

### 1. Backend Configuration & Setup

1. **Navigate to the Backend Directory**:
   ```bash
   cd backend
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create a `.env` file in the root of the `backend/` directory and populate it:
   ```env
   DATABASE_URL="postgresql://<username>:<password>@localhost:5432/<database_name>?schema=public"
   JWT_SECRET="your_secure_jwt_token_secret_here"
   CLIENT_URL="http://localhost:5173"
   
   # Optional SMTP setup for OTP validation (Default mock verification fallback is available)
   EMAIL_USER="example@domain.com"
   EMAIL_PASS="smtp_app_password"
   ```

4. **Initialize Database Schema**:
   If using Prisma during migration:
   ```bash
   npx prisma db push
   ```

5. **Seed Default Credentials**:
   ```bash
   node seed.js
   ```

6. **Boot the Backend Server**:
   ```bash
   npm run dev
   ```

### 2. Frontend Configuration & Setup

1. **Navigate to the Frontend Directory**:
   ```bash
   cd ../frontend
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create/update `.env.development` to point to the backend server:
   ```env
   VITE_API_BASE_URL=http://localhost:3001
   ```

4. **Boot the Frontend Client**:
   ```bash
   npm run dev
   ```
