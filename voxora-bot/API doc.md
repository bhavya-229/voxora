# Voxora (Floatbot Clone) - API Documentation

This document provides a comprehensive overview of the backend APIs, authentication mechanisms, middlewares/aliases, request parameters, response structures, and real-time Socket.io events.

---

## 🔐 Authentication & Global Middlewares (Aliases)

The backend uses JWT (JSON Web Tokens) and cookies for session management. Several authentication middlewares guard access to endpoints:

| Middleware / Alias | Description | Origin / Implementation |
| :--- | :--- | :--- |
| **`protect`** / **`authenticateToken`** | Verifies JWT from request headers (`Authorization: Bearer <token>`) or `jwt` cookies. Populates `req.user` with user details. | `src/middleware/auth.js` / `src/middleware/authMiddleware.js` |
| **`requireUserAuth`** | Ensures `req.user` is present (the caller is an authenticated user/tenant). | `src/middleware/auth.js` |
| **`requireAdminAuth`** / **`isSuperAdmin`** | Restricts endpoints to users with administrative privileges (e.g., `role === 'admin'`). | `src/middleware/auth.js` / `src/middleware/authMiddleware.js` |
| **`upload.single('file')`** | Multer middleware handling document/file uploads. | `src/utils/upload.js` or inline configuration |
| **`upload.single('audio')`** | Multer middleware processing audio streams for STT (Speech-to-Text). | Inline in `src/routes/stt.js` |
| **`upload.single('recording')`** | Multer middleware processing voice recordings in user chats. | Inline in `src/routes/widgetPublic.js` |

---

## 📡 REST API Directory

- Base Endpoint: `/api`
- Nested Agent Endpoint: `/api/agents/:agentId/...`

---

## 1. Authentication Router (`/api/auth`)
**Source:** [`auth.js`](file:///d:/MWX%20Summer%20Internship/Floatbot_Clone/backend/src/routes/auth.js)

### `POST /api/auth/register`
* **Access**: Public
* **Request Body**:
  * `first_name` (String, Required)
  * `last_name` (String, Optional)
  * `email` (String, Required - Corporate address required)
  * `password` (String, Required - Must satisfy security regex)
  * `business_name` (String, Required)
  * `mobile_number` (String, Required - 10 digits)
  * `category` (String, Required)
  * `gst_number` (String, Optional - Format validated)
  * `website_url` (String, Optional - URL validated)
  * `country` (String, Optional - Defaults to "India")
  * `agree_terms` (Boolean, Required - Must be true)
* **Response**:
  * `200 OK`: `{ success: true, message: "Your registration query has been successfully sent to the super admin. Please verify your email." }`
  * `400 Bad Request`: Validation errors or email already registered.
  * `500 Server Error`: Registration error.

### `POST /api/auth/send-otp`
* **Access**: Public
* **Request Body**:
  * `email` (String, Required)
* **Response**:
  * `200 OK`: `{ success: true, message: "OTP sent successfully." }`
  * `400/500 Errors`: Verification/generation errors.

### `POST /api/auth/login`
* **Access**: Public
* **Request Body**:
  * `email` (String, Required)
  * `password` (String, Required)
* **Response**:
  * `200 OK`: Sets cookies. `{ success: true, require2FA: true/false, user: { id, email, first_name... } }`
  * `400/401 Errors`: Missing fields or invalid credentials.

### `POST /api/auth/verify-otp`
* **Access**: Public (used for 2FA Verification)
* **Request Body**:
  * `email` (String, Required)
  * `otp` (String, Required)
* **Response**:
  * `200 OK`: `{ success: true, token, user }`

### `POST /api/auth/logout`
* **Access**: Public
* **Response**:
  * `200 OK`: Clears session cookie. `{ success: true, message: "Logged out successfully" }`

### `GET /api/auth/me`
* **Access**: Authenticated (`protect`)
* **Response**:
  * `200 OK`: Returns authenticated user's profile details.

### `PUT /api/auth/profile`
* **Access**: Authenticated (`protect`)
* **Request Body**:
  * `firstName` (String)
  * `lastName` (String)
  * `businessName` (String)
  * `mobileNumber` (String)
* **Response**:
  * `200 OK`: `{ success: true, user }`

### `PUT /api/auth/change-password`
* **Access**: Authenticated (`protect`)
* **Request Body**:
  * `currentPassword` (String, Required)
  * `newPassword` (String, Required)
* **Response**:
  * `200 OK`: `{ success: true, message: "Password updated successfully" }`

### `GET /api/auth/pricing`
* **Access**: Public
* **Response**:
  * `200 OK`: Returns plan structures and item configurations (`pricing.json`).

### `PUT /api/auth/pricing`
* **Access**: Authenticated Super Admin (`protect` + `requireAdminAuth`)
* **Request Body**: New pricing JSON object.
* **Response**:
  * `200 OK`: `{ success: true, pricing: updatedPricing }`

---

## 2. Agent Management Router (`/api/agents`)
**Source:** [`agents.js`](file:///d:/MWX%20Summer%20Internship/Floatbot_Clone/backend/src/routes/agents.js)

### `GET /api/agents`
* **Access**: Authenticated (`authenticateToken`)
* **Response**:
  * `200 OK`: Array of agents belonging to user's workspace.

### `GET /api/agents/:agentId`
* **Access**: Authenticated (`authenticateToken`)
* **Response**:
  * `200 OK`: Full agent object.

### `POST /api/agents`
* **Access**: Authenticated (`authenticateToken`)
* **Request Body**:
  * `name` (String, Required)
  * `description` (String, Optional)
  * `framework` (String, "agenticflow" or "fixedflow")
* **Response**:
  * `201 Created`: The newly created agent object.

### `DELETE /api/agents/:agentId`
* **Access**: Authenticated (`authenticateToken`)
* **Response**:
  * `200 OK`: `{ success: true, message: "Agent deleted successfully" }`

### `PUT /api/agents/:agentId/pipeline`
* **Access**: Authenticated (`authenticateToken`)
* **Request Body**:
  * `pipeline` (JSON Object)
* **Response**:
  * `200 OK`: Updated agent instance.

### `POST /api/agents/:agentId/chat/pipeline`
* **Access**: Authenticated (`authenticateToken`)
* **Request Body**:
  * `text` (String, user query)
  * `intentGroupId` (String, Optional)
  * `history` (Array of messages)
  * `variables` (Object of session variables)
* **Response**:
  * `200 OK`: `{ success: true, reply, matchedIntent, nextNode, updatedVariables }`

---

## 3. Real-Time Chat Engine (`/api/chat`)
**Source:** [`chat.js`](file:///d:/MWX%20Summer%20Internship/Floatbot_Clone/backend/src/routes/chat.js)

### `GET /api/chat/sessions`
* **Access**: Authenticated (Staff/User)
* **Response**:
  * `200 OK`: List of active/inactive sessions.

### `POST /api/chat/sessions`
* **Access**: Public
* **Request Body**:
  * `agentId` (String, Required)
  * `status` (String, default: "active")
* **Response**:
  * `201 Created`: The newly initialized session resource.

### `GET /api/chat/sessions/:sessionId/messages`
* **Access**: Authenticated
* **Response**:
  * `200 OK`: Array of message entities in chronological order.

### `POST /api/chat/sessions/:sessionId/messages`
* **Access**: Public / Staff
* **Request Body**:
  * `role` (String, "user" | "assistant" | "agent")
  * `content` (String, text payload)
* **Response**:
  * `200 OK`: Message saved confirmation.

### `POST /api/chat/sessions/:sessionId/extract`
* **Access**: Authenticated
* **Response**:
  * `200 OK`: `{ success: true, text: "Formatted transcript string..." }`

---

## 4. Live Chat Operators & Pools (`/api/livechat`)
**Source:** [`livechat.js`](file:///d:/MWX%20Summer%20Internship/Floatbot_Clone/backend/src/routes/livechat.js)

### `GET /api/livechat/pools`
* **Access**: Operator (`requireUserAuth`)
* **Response**:
  * `200 OK`: Operator pools available for assignment.

### `POST /api/livechat/pools`
* **Access**: Operator (`requireUserAuth`)
* **Request Body**:
  * `name` (String, Required)
* **Response**:
  * `201 Created`: New pool instance.

### `GET /api/livechat/sessions`
* **Access**: Operator (`requireUserAuth`)
* **Query Parameters**:
  * `poolId` (String, filter by operator pool)
* **Response**:
  * `200 OK`: List of chat sessions matching filter conditions.

### `POST /api/livechat/sessions/:sessionId/takeover`
* **Access**: Operator (`requireUserAuth`)
* **Response**:
  * `200 OK`: Operator takeover session locked. Triggers `handoff_unlocked` Socket event.

---

## 5. Live Chat Staff Management (`/api/livechat-staff`)
**Source:** [`livechatStaff.js`](file:///d:/MWX%20Summer%20Internship/Floatbot_Clone/backend/src/routes/livechatStaff.js)

### `GET /api/livechat-staff`
* **Access**: Admin (`requireAdminAuth`)
* **Response**:
  * `200 OK`: Array of registered operator accounts.

### `POST /api/livechat-staff`
* **Access**: Admin (`requireAdminAuth`)
* **Request Body**:
  * `username` (String, Required)
  * `email` (String, Required)
  * `password` (String, Required)
  * `displayName` (String, Required)
  * `poolIds` (Array of Strings, Optional)
* **Response**:
  * `201 Created`: New staff member profile created.

### `POST /api/livechat-staff/login`
* **Access**: Public
* **Request Body**:
  * `username` (String, Required)
  * `password` (String, Required)
* **Response**:
  * `200 OK`: Token + Staff details. Sets HttpOnly authorization token cookie.

---

## 6. Model & LLM Engine Routers (`/api/llm` & `/api/managed-models`)
**Source:** [`llm.js`](file:///d:/MWX%20Summer%20Internship/Floatbot_Clone/backend/src/routes/llm.js) and [`managedModels.js`](file:///d:/MWX%20Summer%20Internship/Floatbot_Clone/backend/src/routes/managedModels.js)

### `POST /api/llm/generate`
* **Access**: Public / Authenticated
* **Request Body**:
  * `prompt` (String)
  * `model` (String)
  * `temperature` (Float)
  * `maxTokens` (Integer)
* **Response**:
  * `200 OK`: `{ success: true, text: "Generated LLM response" }`

### `GET /api/managed-models`
* **Access**: Authenticated (`protect`)
* **Response**:
  * `200 OK`: List of models integrated inside the user's workspace profile.

### `POST /api/managed-models`
* **Access**: Authenticated (`protect`)
* **Request Body**:
  * `name`, `provider`, `modelId`, `category`, `apiKeyId`
* **Response**:
  * `201 Created`: Configured model model object.

---

## 7. Knowledge Base Router (`/api/knowledge`)
**Source:** [`knowledge.js`](file:///d:/MWX%20Summer%20Internship/Floatbot_Clone/backend/src/routes/knowledge.js)

### `POST /api/knowledge/upload`
* **Access**: Authenticated
* **Middlewares**: `upload.single('file')`
* **Request Body**:
  * `agentId` (String)
* **Response**:
  * `200 OK`: Vector search node ingested document confirmation status.

### `POST /api/knowledge/text`
* **Access**: Authenticated
* **Request Body**:
  * `agentId` (String, Required)
  * `title` (String, Required)
  * `content` (String, Required)
* **Response**:
  * `200 OK`: Text resource formatted and saved.

### `POST /api/knowledge/scrape`
* **Access**: Authenticated
* **Request Body**:
  * `agentId` (String, Required)
  * `url` (String, Required)
* **Response**:
  * `200 OK`: URL scraped, parsed, and embedded into local vector db stores.

---

## 8. Voice & Transcription Engine (`/api/tts` & `/api/stt`)
**Source:** [`tts.js`](file:///d:/MWX%20Summer%20Internship/Floatbot_Clone/backend/src/routes/tts.js) & [`stt.js`](file:///d:/MWX%20Summer%20Internship/Floatbot_Clone/backend/src/routes/stt.js)

### `POST /api/tts`
* **Access**: Public / Authenticated
* **Request Body**:
  * `text` (String, Required)
  * `voice` (String)
  * `agentId` (String, Optional)
* **Response**:
  * `200 OK`: Audio binary buffer stream (synthesized voice).

### `POST /api/stt`
* **Access**: Public / Authenticated
* **Middlewares**: `upload.single('audio')`
* **Request Body**:
  * `agentId` (String, Optional)
* **Response**:
  * `200 OK`: `{ success: true, text: "Transcribed audio text result..." }`

---

## 9. AI Campaign Management Router (`/api/campaign`)
**Source:** [`campaign.js`](file:///d:/MWX%20Summer%20Internship/Floatbot_Clone/backend/src/routes/campaign.js)

### `POST /api/campaign/send`
* **Access**: Authenticated (`protect`)
* **Request Body**:
  * `campaignId` (String, Required)
  * `campaignName` (String)
  * `type` (String, "sms" | "whatsapp" | "email")
  * `templateContent` (String)
  * `config` (JSON Object)
* **Response**:
  * `200 OK`: `{ success: true, status: "sent", count }`

### `POST /api/campaign/contacts/import`
* **Access**: Authenticated (`protect`)
* **Middlewares**: `upload.single('file')` (typically a CSV containing contact listings)
* **Response**:
  * `200 OK`: `{ success: true, message: "Contacts imported successfully", parsedCount }`

---

## 10. Nested Agent Configuration Routers
These endpoints apply settings specifically to the workspace agent instance.
Base Path: `/api/agents/:agentId`

### Flow Logic Builder (`/flow` & `/fixedflow`)
* **`GET /flow`**: Retrieves agentic layout canvas node/edge configuration details.
* **`PUT /flow`**: Updates structure diagram mappings (expects `groups` JSON in request body).
* **`GET /fixedflow`**: Returns static transition groups.
* **`POST /fixedflow/groups`**: Creates logic groups (expects `name` inside body).

### Code Snippets & Prompts (`/snippets` & `/prompts`)
* **`GET /snippets`** / **`POST /snippets`**: Retrieve or create custom JS execute scripts.
  * Parameters: `name`, `code`, `description`, `testCases`.
* **`GET /prompts`** / **`POST /prompts`**: Retrieve or customize system prompts used in LLM compilation stages.

### Variables & Entities (`/variables` & `/entities`)
* **`GET /variables`** / **`POST /variables`**: Manage custom environment variables.
  * Parameters: `name`, `type`, `value`.
* **`GET /entities`** / **`POST /entities`**: Manage custom entity extraction definitions.
  * Parameters: `name`, `rows` (defining synonyms/matches).

---

## 🔌 Socket.io Real-Time System Events

Real-time communications are routed through Socket.io on port `3002`.

### 📥 Subscribed Client Events
1. **`join_session`**: Client establishes connection room boundaries.
   * *Payload*: `{ sessionId }`
2. **`operator_takeover`**: Operator claims human take-over control on active chatbot sessions.
   * *Payload*: `{ sessionId }`
3. **`send_chat_message`**: Sends immediate message over established socket room line.
   * *Payload*: `{ sessionId, role, content }`
4. **`webrtc_signal`**: For WebRTC streaming negotiation exchanges.
   * *Payload*: `{ sessionId, signal }`

### 📤 Emitted Server Events
1. **`handoff_unlocked`**: Sent to client widget to stop automated chatbot interactions and open operator-chat streams.
   * *Payload*: `{ status: 'agent_connected' }`
2. **`incoming_chat_message`**: Dispatches chat messages in real time.
   * *Payload*: `{ role, content, sent_at }`
3. **`session_terminated`**: Dispatched when backend cleanup removes active sessions.
   * *Payload*: `{ sessionId }`
