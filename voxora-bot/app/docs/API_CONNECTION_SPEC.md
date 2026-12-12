# LiveChat Agent App: REST, Socket.io, & WebRTC Connection Specification

This document details the APIs, WebSockets, and WebRTC protocols used for the liveChat agent-side application. Use this document as the reference implementation guide for building agent interfaces on other platforms (e.g., Flutter).

---

## 🔐 1. REST API Index

All requests require the header:
`Authorization: Bearer <JWT_TOKEN>` (except `/api/livechat-staff/login`).

### A. Staff Authentication
* **Endpoint**: `POST /api/livechat-staff/login`
* **Request Body**:
  ```json
  {
    "username": "agent_username_or_email",
    "password": "agent_password"
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "token": "eyJhbG...",
    "staff": {
      "id": "staff-uuid",
      "username": "agent_username",
      "email": "agent@example.com",
      "displayName": "Agent Name",
      "voiceModel": null,
      "sttModel": null,
      "pools": [
        { "id": "pool-uuid-1", "name": "Voice Support" },
        { "id": "pool-uuid-2", "name": "Chat Support" }
      ]
    }
  }
  ```

---

### B. Verify Profile
* **Endpoint**: `GET /api/livechat-staff/me`
* **Response (200 OK)**:
  ```json
  {
    "id": "staff-uuid",
    "username": "agent_username",
    "email": "agent@example.com",
    "displayName": "Agent Name",
    "voiceModel": null,
    "sttModel": null,
    "pools": [
      { "id": "pool-uuid-1", "name": "Voice Support" }
    ]
  }
  ```

---

### C. Fetch Sessions in Pool Queue
* **Endpoint**: `GET /api/livechat/sessions?poolId=<poolId>`
* **Response (200 OK)**:
  ```json
  [
    {
      "id": "session-uuid",
      "status": "queued",
      "channel": "voice", 
      "startedAt": "2026-07-02T12:00:00.000Z",
      "customer": {
        "name": "Customer Name / Anonymous"
      }
    }
  ]
  ```

---

### D. Takeover / Accept Incoming Session
* **Endpoint**: `POST /api/livechat/sessions/:sessionId/takeover`
* **Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Operator takeover locked."
  }
  ```
* *Note: Instantly triggers `handoff_unlocked` socket event to notify client widget.*

---

### E. Send Message
* **Endpoint**: `POST /api/chat/sessions/:sessionId/messages`
* **Request Body**:
  ```json
  {
    "role": "bot",
    "content": "Hello! How can I help you today?"
  }
  ```
  *(Note: Role "bot" or "assistant" or "agent" sends on behalf of the support desk)*
* **Response (200 OK)**:
  ```json
  {
    "success": true
  }
  ```

---

### F. Fetch Past Session Messages (Chat History)
* **Endpoint**: `GET /api/chat/sessions/:sessionId/messages`
* **Response (200 OK)**:
  ```json
  [
    {
      "id": "message-uuid",
      "role": "user",
      "content": "I need help with my service",
      "sent_at": "2026-07-02T12:01:00.000Z"
    },
    {
      "id": "message-uuid-2",
      "role": "assistant",
      "content": "Sure, let me check that for you.",
      "sent_at": "2026-07-02T12:01:15.000Z"
    }
  ]
  ```

---

### G. Close / Complete Session
* **Endpoint**: `PATCH /api/chat/sessions/:sessionId/transfer`
* **Request Body**:
  ```json
  {
    "status": "completed"
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "success": true
  }
  ```

---

## 🔌 2. Socket.io Real-Time System Events
Connect to Port `3002`. Handshake options should include cookie options or headers if required.

### A. Emitted Client Events (From Agent App to Server)

#### 1. Join Room Room
* **Event**: `join_session`
* **Payload**: `{ "sessionId": "session-uuid" }`
* **Description**: Agent enters a conversation room boundaries to start receiving real-time signals.

#### 2. Claim Handoff Takeover
* **Event**: `operator_takeover`
* **Payload**: `{ "sessionId": "session-uuid" }`
* **Description**: Broadcasts takeover event to the client widget.

#### 3. Send Text Message
* **Event**: `send_chat_message`
* **Payload**: 
  ```json
  {
    "sessionId": "session-uuid",
    "role": "agent",
    "content": "Your text content here"
  }
  ```

#### 4. WebRTC Signaling Frame
* **Event**: `webrtc_signal`
* **Payload**:
  ```json
  {
    "sessionId": "session-uuid",
    "signal": {
      "offer": { ... },       // RTCSessionDescription Offer (when initiating)
      "answer": { ... },      // RTCSessionDescription Answer (when responding)
      "candidate": { ... }    // RTCIceCandidate
    }
  }
  ```

---

### B. Subscribed Server Events (Received by Agent App)

#### 1. Instant Queue Trigger (Queue Alerts!)
* **Event**: `new_session_awaiting`
* **Payload**:
  ```json
  {
    "sessionId": "session-uuid",
    "poolId": "pool-uuid",
    "channel": "voice" // or "chat"
  }
  ```
* **Action**: If agent is in this pool, immediately display a system banner/push notification and play ringtone.

#### 2. Queue Update (Clean UI Sync)
* **Event**: `session_queue_updated`
* **Payload**:
  ```json
  {
    "sessionId": "session-uuid",
    "status": "active" // or "completed"
  }
  ```
* **Action**: Refresh queue stats. If taken by another agent, remove from local list.

#### 3. Taken by Peer Agent
* **Event**: `agent_assigned`
* **Payload**:
  ```json
  {
    "sessionId": "session-uuid",
    "assignedStaffId": "staff-uuid"
  }
  ```
* **Action**: If active agent ID matches, ignore. Otherwise, close conversation locally (it was stolen/taken by another agent).

#### 4. Customer Message
* **Event**: `incoming_chat_message`
* **Payload**:
  ```json
  {
    "sessionId": "session-uuid",
    "role": "user",
    "content": "Message content",
    "sent_at": "2026-07-02T12:05:00.000Z"
  }
  ```

#### 5. Session Closed / Customer Left
* **Event**: `session_terminated`
* **Payload**:
  ```json
  {
    "sessionId": "session-uuid"
  }
  ```

#### 6. WebRTC Signaling Receiver
* **Event**: `webrtc_signal`
* **Payload**:
  ```json
  {
    "signal": {
      "offer": { ... },
      "answer": { ... },
      "candidate": { ... }
    }
  }
  ```

---

## 📞 3. WebRTC Audio Streaming Protocol

To establish real-time agent <-> client peer calling:

```mermaid
sequenceDiagram
    participant Agent App (Flutter)
    participant Socket Server
    participant Customer App (Browser)

    Note over Agent App, Customer App: WebRTC P2P Connection Setup (ICE Negotiation)
    
    Agent App->>Socket Server: emit 'webrtc_signal' { sessionId, signal: { offer } }
    Socket Server->>Customer App: forward 'webrtc_signal' { signal: { offer } }
    
    Customer App->>Socket Server: emit 'webrtc_signal' { sessionId, signal: { answer } }
    Socket Server->>Agent App: forward 'webrtc_signal' { signal: { answer } }

    rect rgb(200, 220, 255)
        Note over Agent App, Customer App: Interactive Connectivity Establishment (ICE)
        loop ICE Candidate Exchange
            Agent App->>Socket Server: emit 'webrtc_signal' { candidate }
            Socket Server->>Customer App: forward candidate
            Customer App->>Socket Server: emit 'webrtc_signal' { candidate }
            Socket Server->>Agent App: forward candidate
        end
    end

    Note over Agent App, Customer App: WebRTC P2P Call Connected (Direct audio flowing)
```

### Connection Rules:
1. **Initiation**: The caller (typically Agent app after taking over a "voice" session) initializes `RTCPeerConnection` with STUN server (`stun:stun.l.google.com:19302`).
2. **Audio Track**: Local microphone track is captured using `navigator.mediaDevices.getUserMedia` (in Flutter, using `navigator.mediaDevices.getUserMedia({'audio': true, 'video': false})`) and added to the peer connection.
3. **Candidate Gathering**: Listen to `onicecandidate` callback. Send candidates via Socket under `webrtc_signal` with `{ candidate: candidate }`.
4. **Offer Creation**: Create offer SDP, set local description, and emit `webrtc_signal` offer.
5. **Signaling Receiver**: 
   * If a remote `offer` is received, set remote description, create answer, set local description, and emit `webrtc_signal` answer.
   * If a remote `answer` is received, set remote description.
   * Add any received remote `candidate`s using `addIceCandidate()`. Keep a queue if remote description isn't set yet.
6. **Remote Stream**: Listen to `ontrack` callback to get the remote audio stream and route it to the speaker/earpiece.
