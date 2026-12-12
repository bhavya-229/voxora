# Voxora Platform API Documentation

This document contains a comprehensive reference of all backend route endpoints, middlewares, payload definitions, and responses used in the Voxora project, extracted directly from `backend/src/routes/` and their respective controller logic.

---

## Table of Contents
1. [Super Admin Routing (`/api/admin`)](#1-super-admin-routing-apisadmin)
2. [Agent M Sub-Agents (`/api/agents/:agentId/agentm`)](#2-agent-m-sub-agents-apiagentsagentidagentm)
3. [General Agents Interface (`/api/agents`)](#3-general-agents-interface-apiagents)
4. [AI Copilot / Assistant Architect (`/api/ai-architect`)](#4-ai-copilot-assistant-architect-apiai-architect)
5. [API Keys Vault (`/api/api-keys`)](#5-api-keys-vault-apiapi-keys)
6. [Authentication & Profile (`/api/auth`)](#6-authentication--profile-apiauth)
7. [Marketing Campaigns (`/api/campaign`)](#7-marketing-campaigns-apicampaign)
8. [Chat Conversations Engine (`/api/chat`)](#8-chat-conversations-engine-apichat)
9. [Entity Management (`/api/agents/:agentId/entities`)](#9-entity-management-apiagentsagentidentities)
10. [Fixed Flow Graph (`/api/agents/:agentId/fixedflow`)](#10-fixed-flow-graph-apiagentsagentidfixedflow)
11. [Visual Flow Canvas Sync (`/api/agents/:agentId/flows`)](#11-visual-flow-canvas-sync-apiagentsagentidflows)
12. [Intent & Slot Classifications](#12-intent--slot-classifications)
13. [Knowledge Base Vector Store (`/api/knowledge`)](#13-knowledge-base-vector-store-apiknowledge)
14. [Live Chat Escalation Pools (`/api/livechat`)](#14-live-chat-escalation-pools-apilivechat)
15. [CRM Support Staff Directory (`/api/livechat/staff`)](#15-crm-support-staff-directory-apilivechatstaff)
16. [LLM Conversational Generation (`/api/llm`)](#16-llm-conversational-generation-apillm)
17. [Provider Model Integrations (`/api/managed-models`)](#17-provider-model-integrations-apimanaged-models)
18. [Voice Personas Settings (`/api/personas`)](#18-voice-personas-settings-apipersonas)
19. [Agent Prompt Templates (`/api/agents/:agentId/prompts`)](#19-agent-prompt-templates-apiagentsagentidprompts)
20. [Custom Code Snippets (`/api/agents/:agentId/snippets`)](#20-custom-code-snippets-apiagentsagentidsnippets)
21. [Speech-To-Text Transcription (`/api/stt`)](#21-speech-to-text-transcription-apistt)
22. [Text-To-Speech Synthesis (`/api/tts`)](#22-text-to-speech-synthesis-apitts)
23. [Agent Session Variables (`/api/agents/:agentId/variables`)](#23-agent-session-variables-apiagentsagentidvariables)
24. [Public Chat Widget Interface (`/api/widget/public`)](#24-public-chat-widget-interface-apiwidgetpublic)

---

## 1. Super Admin Routing (`/api/admin`)
* **Base Path**: `/api/admin`

### POST `/login`
* **Description**: Authenticates Super Admin credentials and handles multi-factor authentication (MFA) initialization.
* **Payload (JSON Body)**:
  * `email` (string, required)
  * `password` (string, required)
* **Response (200 OK)**:
  * **First-Time Setup (2FA Not Enrolled)**: 
    ```json
    {
      "success": true,
      "require2FA": true,
      "setupRequired": true,
      "qrCodeUrl": "data:image/png;base64,...",
      "secret": "MFA_SECRET_KEY",
      "email": "admin@voxora.io"
    }
    ```
  * **Subsequent Login**:
    ```json
    {
      "success": true,
      "require2FA": true,
      "setupRequired": false,
      "email": "admin@voxora.io"
    }
    ```

### POST `/verify-otp`
* **Description**: Verifies Google Authenticator TOTP codes and issues JWT session tokens.
* **Payload (JSON Body)**:
  * `email` (string, required)
  * `otp` (string, required)
  * `secret` (string, optional)
* **Response (200 OK)**:
  ```json
  {
    "success": true,
    "token": "JWT_TOKEN_STRING",
    "user": { "email": "admin@voxora.io", "name": "Super Admin" }
  }
  ```

### GET `/dashboard`
* **Description**: Returns dashboard statistics (aggregate counts of users, subscriptions, agents) and summaries of all tenant companies, their active bots, and synced knowledge base assets.
* **Middleware**: `authenticateToken`, `isSuperAdmin`
* **Response (200 OK)**:
  ```json
  {
    "totalUsers": 42,
    "activeSubscriptions": 18,
    "totalAgentsBuilt": 95,
    "tenants": [
      {
        "id": "tenant-uuid-1",
        "name": "Jane Doe",
        "business": "Acme Corp",
        "email": "jane@acme.com",
        "plan": "Premium",
        "agents": 3,
        "agentsList": [{ "id": "agent-uuid", "name": "Support Bot", "status": "active" }],
        "kbCount": 5,
        "kbList": [{ "id": "kb-uuid", "source": "FAQ.xlsx", "type": "Excel Upload", "chunks": "15" }],
        "status": "Active"
      }
    ]
  }
  ```

### PUT `/tenants/:id/toggle-approve`
* **Description**: Toggles approval flag on a tenant's account, allowing or revoking dashboard login access.
* **Middleware**: `authenticateToken`, `isSuperAdmin`

### PUT `/tenants/:id`
* **Description**: Modifies general tenant profile settings, plans, and overrides 2FA enrollment flags.
* **Middleware**: `authenticateToken`, `isSuperAdmin`
* **Payload (JSON Body)**:
  * `firstName` (string), `lastName` (string), `businessName` (string), `email` (string), `planType` (string), `approved` (boolean), `is2faEnabled` (boolean)

### POST `/tenants/:id/reset-2fa`
* **Description**: Clears the Google Authenticator secret, forcing the tenant to enroll a new device on their next login.
* **Middleware**: `authenticateToken`, `isSuperAdmin`

### DELETE `/tenants/:id`
* **Description**: Cascading deletion of all workspaces, associated agents, logs, flow files, and finally deletes the tenant user record from the database.
* **Middleware**: `authenticateToken`, `isSuperAdmin`

### PUT `/agents/:id/status`
* **Description**: Super admin action to force change the execution status of any deployed AI agent.
* **Middleware**: `authenticateToken`, `isSuperAdmin`
* **Payload (JSON Body)**:
  * `status` (string, required - e.g. "active", "suspended")

### GET `/infrastructure/stats`
* **Description**: Consumption stats showing LLM token usage and TTS character outputs grouped by tenant agents.
* **Middleware**: `authenticateToken`, `isSuperAdmin`

### GET `/knowledge/stats`
* **Description**: Returns Qdrant total points count, collection storage size in MB, scraper failure rates (past 24h), and lists of recent successful uploads and failed scrapers.
* **Middleware**: `authenticateToken`, `isSuperAdmin`

---

## 2. Agent M Sub-Agents (`/api/agents/:agentId/agentm`)
* **Base Paths**: `/api/agents/:agentId/agentm` and `/api/agents/:agentId/multi-agents`
* **Description**: Configures multi-agent routing steps and coordinator child agents.

### GET `/` or `/:id`
* **Description**: Lists all sub-agents (sorting the coordinator `Master_agent` first) or gets a single sub-agent by ID.
* **Middleware**: `protect`

### POST `/`
* **Description**: Registers a child routing agent.
* **Middleware**: `protect`
* **Payload (JSON Body)**:
  * `name` (string, required)
  * `prompt` (string, required)
  * `tools` (array of strings - e.g. `["transition", "knowledge_base"]`)
  * `model` (string, default: "llama-3.3-70b-versatile")
  * `temperature` (number, default: 0.7)
  * `maxTokens` (number, default: 200)
  * `topP` (number, default: 0.9)
  * `voiceModel` / `sttModel` (string/UUIDs)
  * `voiceRate` / `voicePitch` (numbers)
  * `voiceLang` (string, default: "en-US")

### PUT `/:id`
* **Description**: Modifies sub-agent configuration. Enforces a constraint preventing renaming of the core `Master_agent`.
* **Middleware**: `protect`

### DELETE `/:id`
* **Description**: Deletes a sub-agent. Block prevents deletion of the core `Master_agent`.
* **Middleware**: `protect`

---

## 3. General Agents Interface (`/api/agents`)
* **Base Path**: `/api/agents`

### GET `/`
* **Description**: Fetches all agents created by the logged-in user.
* **Middleware**: `authenticateToken`

### GET `/:agentId`
* **Description**: Fetches detailed configurations, structural directory groups, steps, flows, variables, and voice timeout details.
* **Middleware**: `authenticateToken`

### POST `/`
* **Description**: Provisions a new agent. Sets up a default "Welcome Intent" text step block if the agent is created in `fixedflow` mode.
* **Middleware**: `authenticateToken`
* **Payload (JSON Body)**:
  * `name` (string, required)
  * `framework` (string, required - "fixedflow" or "agenticflow")
  * `useCase` (string), `description` (string), `allowedDomains` (array of strings)

### DELETE `/:agentId`
* **Description**: Triggers cascadable deletion of session metrics, messages, and folder structures.
* **Middleware**: `authenticateToken`

### PUT `/:agentId/pipeline`
* **Description**: Syncs active pipeline modules (e.g. classification, cognitive search, prompt generation).
* **Middleware**: `authenticateToken`
* **Payload (JSON Body)**:
  * `pipeline` (array)

### PUT `/:agentId/confidence`
* **Description**: Adjusts confidence threshold metrics.
* **Middleware**: `authenticateToken`

### PUT `/:agentId/voice-settings`
* **Description**: Modifies voice synthesis speed, pitch parameters, voice models, and timeout triggers.
* **Middleware**: `authenticateToken`
* **Payload (JSON Body)**:
  * `voiceModel` (string), `sttModel` (string), `voiceRate` / `voicePitch` (numbers), `voiceLang` (string), `missedCallTimeout` / `voicemailTimeout` (integers)

### POST `/:agentId/chat/pipeline`
* **Description**: Runs test execution of pipeline modules for dry-run debugging.
* **Middleware**: `authenticateToken`
* **Payload (JSON Body)**:
  * `text` (string, required), `intentGroupId` (string), `history` (array), `variables` (object)

### POST `/test-webhook`
* **Description**: Tests webhook target endpoints with dummy state context interpolations.
* **Middleware**: `authenticateToken`

---

## 4. AI Copilot / Assistant Architect (`/api/ai-architect`)
* **Base Path**: `/api/ai-architect`

### POST `/brainstorm`
* **Description**: Interative conversational requirements gatherer for the bot.
* **Middleware**: `authenticateToken`
* **Payload (JSON Body)**:
  * `messages` (array of chat messages, required)

### POST `/compile`
* **Description**: Compiles requirements brainstorming logs into fully provisioned database architectures (flows, nodes, connections, variables, and live chat queues) automatically.
* **Middleware**: `authenticateToken`
* **Payload (JSON Body)**:
  * `messages` (array of chat messages, required)

---

## 5. API Keys Vault (`/api/api-keys`)
* **Base Path**: `/api/api-keys`

### GET `/`
* **Description**: Lists all API keys with masked key values.
* **Middleware**: `protect`

### POST `/`
* **Description**: Saves a new third-party integration API key (e.g. ElevenLabs, Groq, Sarvam).
* **Middleware**: `protect`
* **Payload (JSON Body)**:
  * `name` (string, required), `provider` (string, required), `category` (string, default: "chat"), `value` (string, required)

### PUT `/:id` / DELETE `/:id`
* **Description**: Modifies properties or drops key credential.
* **Middleware**: `protect`

---

## 6. Authentication & Profile (`/api/auth`)
* **Base Path**: `/api/auth`

### POST `/register`
* **Description**: Registers accounts. Enforces corporate email validation and strong password formats.
* **Payload (JSON Body)**:
  * `first_name` (string, required), `email` (string, required), `password` (string, required), `business_name` (string, required), `mobile_number` (string, required), `agree_terms` (boolean, required)

### POST `/send-otp`
* **Description**: Sends registration verification OTP email.

### POST `/login`
* **Description**: User login. Verifies email verification status and admin approval, then triggers 2FA enrollment/verification.

### POST `/verify-otp`
* **Description**: Verifies login/registration codes. Returns JWT session tokens.

### GET `/me`
* **Description**: Fetches details of the logged-in user.
* **Middleware**: `protect`

### PUT `/profile` / PUT `/change-password`
* **Description**: Updates profile details or password.
* **Middleware**: `protect`

### Razorpay Subscription Integration Endpoints:
* **POST `/create-order`**: Creates a Razorpay subscription order (requires `protect`).
* **POST `/verify-payment`**: Verifies payment signature and provisions billing cycles (requires `protect`).
* **POST `/custom-pack-request`**: Requests custom quote setup.

---

## 7. Marketing Campaigns (`/api/campaign`)
* **Base Path**: `/api/campaign`

### POST `/send`
* **Description**: Dispatches marketing messages asynchronously (background dispatch) via Gmail or WhatsApp API integrations.
* **Middleware**: `protect`
* **Payload (JSON Body)**:
  * `campaignId` (string, required), `type` (string, required - "Gmail" or "WhatsApp"), `templateContent` (string, required), `config` (object containing keys)

### GET/POST/PUT/DELETE `/templates`
* **Description**: CRUD endpoints for message template structures.
* **Middleware**: `protect`

### GET/POST/PATCH/DELETE `/list`
* **Description**: CRUD endpoints for marketing campaigns.
* **Middleware**: `protect`

### POST `/contacts/import`
* **Description**: Bulk imports contacts from xlsx sheet.
* **Middleware**: `protect`, `upload.single('file')`

---

## 8. Chat Conversations Engine (`/api/chat`)
* **Base Path**: `/api/chat`

### GET `/sessions`
* **Description**: Lists active and historic chat sessions.
* **Middleware**: `authenticateToken`

### POST `/sessions`
* **Description**: Creates a new session. Initializes variables from the agent blueprint configuration.
* **Middleware**: `authenticateToken`

### POST `/:sessionId/messages`
* **Description**: Processes user input through either the Fixed Flow or Agentic Flow engine loops. Acknowledges locks if the conversation is assigned to human operators.
* **Middleware**: `authenticateToken`
* **Payload (JSON Body)**:
  * `role` (string, required - "user" or "bot"), `content` (string, required), `node_id` (string), `isSimulator` (boolean)

### POST `/:sessionId/extract`
* **Description**: Emails HTML conversation transcripts.
* **Middleware**: `authenticateToken`

### PATCH `/:sessionId/transfer`
* **Description**: Connects session to live agent pools and emits WS signals.
* **Middleware**: `authenticateToken`
* **Payload (JSON Body)**:
  * `status` (string, default: "awaiting_agent"), `target_group_id` (string - Pool ID UUID)

---

## 9. Entity Management (`api/agents/:agentId/entities`)
* **Base Path**: `/api/agents/:agentId/entities`

### GET/POST/PUT/DELETE
* **Description**: CRUD endpoints for Custom Intent Entity arrays (`rows`).
* **Middleware**: `authenticateToken`

---

## 10. Fixed Flow Graph (`/api/agents/:agentId/fixedflow`)
* **Base Path**: `/api/agents/:agentId/fixedflow`

### GET `/`
* **Description**: Fetches flowchart directories, groups, and steps.
* **Middleware**: `authenticateToken`

### POST/PUT/DELETE `/groups` (and `/:groupId`)
* **Description**: Group folder directories management.
* **Middleware**: `authenticateToken`

### POST/PUT/DELETE `/groups/:groupId/flows` (and `/:flowId`)
* **Description**: Step sequence flows management.
* **Middleware**: `authenticateToken`

### POST `/flows/copy`
* **Description**: Copies an existing flow between groups.
* **Middleware**: `authenticateToken`
* **Payload (JSON Body)**:
  * `target_group_id`, `source_flow_id` (strings, required), `new_flow_name` (string)

---

## 11. Visual Flow Canvas Sync (`/api/agents/:agentId/flows`)
* **Base Path**: `/api/agents/:agentId/flows`

### GET `/` / PUT `/`
* **Description**: Syncs flow variant diagrams (nodes/edges coordinate layouts). Logs modifications in audit tables.
* **Middleware**: `authenticateToken`

---

## 12. Intent & Slot Classifications
* **Base Paths**: `/api/agents/:agentId/intent-groups` and `/api/agents/:agentId/intents`
* **Description**: CRUD paths for client training phrases and setting up slot routing configurations.
* **Middleware**: `authenticateToken`

---

## 13. Knowledge Base Vector Store (`/api/knowledge`)
* **Base Path**: `/api/knowledge`

### POST `/upload`
* **Description**: Uploads Excel documents, parsing row titles and text contents, generating dense vector embeddings using local `Xenova/all-mpnet-base-v2`, and writing to Qdrant.
* **Middleware**: `upload.single('file')`
* **Payload (Multipart Form)**:
  * `agentId` (string, required), `file` (file buffer, required)

### GET `/:agentId` / DELETE `/:resourceId`
* **Description**: Lists knowledge base items or deletes records from PostgreSQL and Qdrant.

### POST `/text`
* **Description**: Indexes text snippets in vector collections.
* **Payload (JSON Body)**:
  * `agentId` (string), `title` (string), `content` (string)

### POST `/scrape`
* **Description**: Web page crawler. Strips CSS/JS styles, executes sliding-window overlapping chunking, generates semantic titles, and indexes results in Qdrant collections.
* **Payload (JSON Body)**:
  * `agentId` (string), `url` (string)

---

## 14. Live Chat Escalation Pools (`/api/livechat`)
* **Base Path**: `/api/livechat`

### GET `/pools` / POST `/pools` / DELETE `/pools/:poolId`
* **Description**: Lists, registers, and deletes support group pools.
* **Middleware**: `requireUserAuth`

### GET `/sessions`
* **Description**: Returns chat queues filtering for 'awaiting_agent', 'agent_connected', 'missed_call', or 'voicemail' status indicators.
* **Middleware**: `requireUserAuth`

### POST `/sessions/:sessionId/takeover`
* **Description**: Assigns the conversation to a human operator, setting status to 'agent_connected'. Emits websocket alerts (`handoff_unlocked`, `agent_assigned`, `session_queue_updated`).
* **Middleware**: `requireUserAuth`

---

## 15. CRM Support Staff Directory (`/api/livechat/staff`)
* **Base Path**: `/api/livechat/staff`

### GET `/` / POST `/` / PUT `/:id` / DELETE `/:id`
* **Description**: CRM staff accounts management.
* **Middleware**: `requireAdminAuth`

### POST `/login`
* **Description**: Staff authentication. Returns JWT token and staff profiles.
* **Payload (JSON Body)**:
  * `username` (string), `password` (string)

### GET `/me`
* **Description**: Returns logged-in staff profile.

### POST `/fcm-token` / DELETE `/fcm-token`
* **Description**: Registers/deletes FCM tokens for mobile push notifications.
* **Payload (JSON Body)**:
  * `fcmToken` (string, required)

---

## 16. LLM Conversational Generation (`/api/llm`)
* **Base Path**: `/api/llm`

### POST `/generate`
* **Description**: Contextual generation query. Performs vector matching searches if cognitive search is enabled, injecting context before calling Groq.
* **Payload (JSON Body)**:
  * `prompt` (string), `temperature` (number), `model` (string), `agentId` (string), `cognitiveSearchEnabled` (boolean)

---

## 17. Provider Model Integrations (`/api/managed-models`)
* **Base Path**: `/api/managed-models`

### GET `/` / POST `/` / PUT `/:id` / DELETE `/:id`
* **Description**: CRUD operations on managed model integrations.
* **Middleware**: `protect`
* **Payload for POST**:
  * `name`, `provider`, `modelId`, `category` (e.g. "chat", "stt", "tts"), `apiKeyId`, `status`

### ElevenLabs Proxy Routes:
* **GET `/elevenlabs/voices`**: Lists ElevenLabs voice identities.
* **POST `/elevenlabs/voices/:voiceId/edit`**: Updates voice properties on ElevenLabs.
* **POST `/elevenlabs/voices/design`**: Generates voice preview streams from prompts.
* **POST `/elevenlabs/voices/design/create`**: Commits designed voice configurations to ElevenLabs libraries.

---

## 18. Voice Personas Settings (`/api/personas`)
* **Base Path**: `/api/personas`

### GET `/` / GET `/:id` / POST `/` / PUT `/:id` / DELETE `/:id`
* **Description**: CRUD endpoints for user-configured voice personas.
* **Middleware**: `protect`

### POST `/test`
* **Description**: Converts text to speech for configuration previews. Stores generated audio in a local disk cache (`/cache/personas_test`) via MD5 hash checks of parameters.
* **Middleware**: `protect`
* **Payload (JSON Body)**:
  * `voiceId` (string), `apiKeyId` (string), `text` (string), `voiceSettings` (object)

---

## 19. Agent Prompt Templates (`/api/agents/:agentId/prompts`)
* **Base Path**: `/api/agents/:agentId/prompts`
* **Description**: CRUD endpoints for prompt configurations (system prompts, models, temperature parameters).
* **Middleware**: `protect`

---

## 20. Custom Code Snippets (`/api/agents/:agentId/snippets`)
* **Base Path**: `/api/agents/:agentId/snippets`
* **Description**: CRUD endpoints for running custom inline Javascript evaluations.
* **Middleware**: `protect`

---

## 21. Speech-To-Text Transcription (`/api/stt`)
* **Base Path**: `/api/stt`

### POST `/`
* **Description**: Transcribes uploaded voice files to text using ElevenLabs or Sarvam AI based on staff or agent model settings. Logs usage to PostgreSQL tables.
* **Middleware**: `upload.single('audio')`
* **Payload (Multipart Form)**:
  * `audio` (file buffer, required), `agentId` / `staffId` (strings)

---

## 22. Text-To-Speech Synthesis (`/api/tts`)
* **Base Path**: `/api/tts`

### POST `/`
* **Description**: Synthesizes text inputs to speech audio using cached files (`/cache/tts`) or proxies requests to ElevenLabs, OpenAI, Local Voice Server, Mistral, or Sarvam AI.
* **Payload (JSON Body)**:
  * `text` (string, required), `voice` (string), `agentId` / `staffId` (strings)
* **Response**: Returns binary audio buffers (`audio/mpeg` or `audio/wav`).

### POST `/public`
* **Description**: Landing page preview endpoint using Sarvam AI.

---

## 23. Agent Session Variables (`/api/agents/:agentId/variables`)
* **Base Path**: `/api/agents/:agentId/variables`
* **Description**: CRUD endpoints for setting up custom session variables. Converts values according to type definitions (e.g. JSON, number, boolean).
* **Middleware**: `protect`

---

## 24. Public Chat Widget Interface (`/api/widget/public`)
* **Base Path**: `/api/widget/public`

### GET `/agents/:agentId/init`
* **Description**: Public widget schema initializer. Returns flows, groups, entry points, and multi-agent configs.

### POST `/chat/sessions`
* **Description**: Spawns a clean chat session anchor.

### POST `/chat/sessions/:sessionId/messages`
* **Description**: Commits customer chat frames, sanitizes inputs, and triggers CRM variable extraction.

### PATCH `/chat/sessions/:sessionId/transfer`
* **Description**: Requests human escalation support transfers.

### PATCH `/chat/sessions/:sessionId`
* **Description**: Updates session status and feedback scores.

### POST `/chat/sessions/:sessionId/extract`
* **Description**: Triggers HTML email transcript dispatch.

### POST `/chat/sessions/:sessionId/recording`
* **Description**: Accepts audio call recordings and corrects seekable WebM container formats using background FFmpeg execution.
* **Middleware**: `upload.single('recording')`
* **Payload (Multipart Form)**:
  * `recording` (file buffer, required), `duration` (number of seconds)

### GET `/restaurant/check-availability`
* **Description**: Mock Restaurant checking endpoint. Translates 12h/24h times. Excludes 9 PM slots.
* **Query Parameters**:
  * `party_size` (integer), `booking_time` (string)

### POST `/restaurant/book` / POST `/restaurant/cancel`
* **Description**: Mock Booking confirmation and cancellation endpoints.
