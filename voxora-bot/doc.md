# 📞 Inbound VoIP-to-WebRTC Integration Specification

This document provides the complete integration parameters, API endpoints, WebSocket signaling protocols, and media standards required to bridge an external SIP Trunk / VoIP Gateway into our platform's WebRTC channel.

---
**Socket URL**: wss://voxora.com:3002/socket.io/?EIO=4&transport=websocket
**agent_id**: 7939ee9e-1f80-47bf-a02a-2bf498619f89
**REST Endpoints**: Listed Below
 
---

##  System Architecture

Our platform manages real-time voice sessions using a combination of HTTP REST APIs (for call initialization) and WebSockets via Socket.io (for WebRTC SDP/ICE signaling). 

### The Two-Phase Call Flow
Media gateway/server must handle calls in two phases:

```
[Inbound PSTN / SIP Call]
         │
         ▼
[Your VoIP Gateway / Asterisk Server]
         │
         ├─► 1. HTTP POST /api/public/chat/sessions ──► [Our Backend Server]
         │      (Creates Call Session & Maps Agent ID)       │
         │                                                   ▼ (Returns sessionId)
         ├─► 2. Connect WebSocket (wss://...:3002) ◄─────────┘
         │      (Joins room: sessionId)
         │
         ▼ 3. Negotiate WebRTC (Opus, DTLS-SRTP)
[Our Client Browser / Operator Console]
```

* **Phase 1 (Automated AI Bot)**: Audio is exchanged as files via REST APIs (`POST /api/stt` and `POST /api/tts`). A persistent WebSocket is kept open but WebRTC media streaming is inactive.
* **Phase 2 (Live Operator Handoff)**: WebRTC P2P audio streaming is initialized over the existing WebSocket connection when a human operator takes over the call.

---

## 🔑 1. Session Initialization (HTTP REST API)

Before opening a WebSocket connection, you must request a session context linked to the target Agent ID.

* **Method**: `POST`
* **Production Endpoint**: `https://voxora.com/api/public/chat/sessions`
* **Headers**: 
  * `Content-Type: application/json`
* **Request Body**:
  ```json
  {
    "agent_id": "7939ee9e-1f80-47bf-a02a-2bf498619f89",
    "channel": "voice",
    "user_identifier": "<CALLER_PHONE_NUMBER_OR_SIP_URI>"
  }
  ```
* **Response Body (200 OK)**:
  ```json
  {
    "id": "e4b9d072-4d1a-4fe6-bcf0-6d4323ab9f90",
    "variablesSnapshot": {
      "sys_active_flow_id": "..."
    }
  }
  ```
  *(Save the `"id"` field. This is your `sessionId` used in WebSocket room routing).*

---

## ⚡ 2. WebSocket Signaling Connection

After initializing the session, your gateway must connect to our signaling server to negotiate WebRTC parameters.

* **Signaling Protocol**: Socket.io (v4.x client)
* **Production URL**: `wss://voxora.com:3002/socket.io/?EIO=4&transport=websocket`
* **Transport Mode**: WebSocket (`transports: ['websocket']`)

---

## 💬 3. Signaling Payload Schemas

If your gateway uses the **Socket.io Client Library**, emit the following events directly:

### Step 1: Join Call Room
Join the isolated channel for the session to receive signaling events.
* **Event Name**: `join_session`
* **Payload**:
  ```json
  {
    "sessionId": "<SESSION_ID_FROM_STEP_1>"
  }
  ```

### Step 2: Emit WebRTC Offer (SDP)
Generate and transmit the SDP parameters for the caller's audio track.
* **Event Name**: `webrtc_signal`
* **Payload**:
  ```json
  {
    "sessionId": "<SESSION_ID_FROM_STEP_1>",
    "signal": {
      "offer": {
        "type": "offer",
        "sdp": "v=0\r\no=- 420803565020... (Standard SDP offer payload)"
      }
    }
  }
  ```

### Step 3: Listen for SDP Answer
Listen for the answering SDP packet from our client browser/operator.
* **Event Name to Listen**: `webrtc_signal`
* **Incoming Payload Format**:
  ```json
  {
    "signal": {
      "answer": {
        "type": "answer",
        "sdp": "v=0\r\no=- 874052309482... (Standard SDP answer payload)"
      }
    }
  }
  ```

### Step 4: Stream ICE Candidates (Bidirectional)
Exchange candidate network paths as they are gathered.
* **Event Name**: `webrtc_signal`
* **Payload Format (Send & Receive)**:
  ```json
  {
    "sessionId": "<SESSION_ID_FROM_STEP_1>",
    "signal": {
      "candidate": {
        "candidate": "candidate:842130496 1 udp 1686052607 192.168.1.150 51432 typ host...",
        "sdpMid": "0",
        "sdpMLineIndex": 0
      }
    }
  }
  ```

---

## 📨 4. Raw WebSocket Frame Formats (For Non-Socket.io Clients)

If your gateway uses a standard raw WebSocket implementation (without the Socket.io client SDK), you must prepend all text frames with Engine.io/Socket.io serialization wrappers (`42` prefix):

* **Handshake complete**: Open connection to `wss://voxora.com:3002/socket.io/?EIO=4&transport=websocket`. Receive Engine.io handshake frame (`0{...}`). Send `40` to complete Socket.io namespace handshake.
* **Join Room Frame**:
  `42["join_session",{"sessionId":"<SESSION_ID_FROM_STEP_1>"}]`
* **Send SDP Offer Frame**:
  `42["webrtc_signal",{"sessionId":"<SESSION_ID_FROM_STEP_1>","signal":{"offer":{"type":"offer","sdp":"<SDP_CONTENT>"}}}]`
* **Receive SDP Answer Frame**:
  `42["webrtc_signal",{"signal":{"answer":{"type":"answer","sdp":"<SDP_CONTENT>"}}}]`
* **Exchange ICE Candidates Frame**:
  `42["webrtc_signal",{"sessionId":"<SESSION_ID_FROM_STEP_1>","signal":{"candidate":{"candidate":"<CANDIDATE_STR>","sdpMid":"0","sdpMLineIndex":0}}}]`

---

## 🔒 5. Media & Network Requirements

Our WebRTC endpoints termination profiles require:

* **Encryption**: Mandatory **DTLS-SRTP** handshakes. Plain RTP media is rejected.
* **ICE/STUN Resolution**: Candidates must resolve using:
  * `stun:stun.l.google.com:19302`
* **Audio Codecs**:
  1. **Opus** (48kHz, mono/stereo)
  2. **G.711 (PCMU / PCMA)** (Fallback)
