# LiveChat CRM: Asterisk Virtual Number (DID) Setup Guide

This document outlines the architectural roadmap for connecting external public virtual phone numbers (such as those from Twilio, Telnyx, Plivo) into the local Asterisk PBX, so they route seamlessly to the LiveChat React Support Console via SIP.js.

## 1. Purchase a SIP Trunk and Virtual Number (DID)
You must acquire a Direct Inward Dialing (DID) number from a VoIP carrier that supports standard SIP Trunking.
Providers like **Twilio** and **Telnyx** offer excellent programmatic control and standard SIP Trunk credentials.

## 2. Connect Carrier to Asterisk (`pjsip.conf`)
You need to establish a secure SIP Trunk between the carrier and your Asterisk PBX. 
Modify your `/etc/asterisk/pjsip.conf` to add the endpoint using the credentials your provider assigned to you:

```ini
[twilio-trunk]
type=endpoint
transport=transport-udp  ; Use UDP, TCP, or TLS depending on your carrier's requirement
context=from-external    ; Route context determining inbound call flow
disallow=all
allow=ulaw,alaw          ; High compatibility phone call codecs
```

*Note: Depending on your carrier, you may also require an `aor` (Address of Record), `auth`, and `registration` block in `pjsip.conf` if they require outbound registration.*

## 3. Define Inbound Routing (`extensions.conf`)
When a customer calls the public virtual number, Asterisk captures it in the `[from-external]` context.
You instruct Asterisk to bridge that call to the React CRM (which is securely registered as a `WSS` WebRTC endpoint, typically Ext 200).

Make the following modifications to `/etc/asterisk/extensions.conf`:

```ini
[from-external]
; Log the incoming call to the public number (e.g., +15551234567)
exten => +15551234567,1,NoOp(Incoming Customer Call from Public Number)

; Attempt to ring the React CRM Support Desk endpoint for 30 seconds
exten => +15551234567,n,Dial(PJSIP/200, 30)

; =========================================
; --------- FAILOVER ROUTING LOGIC --------
; =========================================

; Fallback 1: If the LiveChat agent is offline or busy, push to Asterisk Voicemail
exten => +15551234567,n,VoiceMail(200@default, u)

; Fallback 2: Alternatively, push the call to an automated AI Voicebot logic hook
; exten => +15551234567,n,AGI(start_ai_assistant_bot.agi)

; End the call structure
exten => +15551234567,n,Hangup()
```

## Front-end React Lifecycle Behavior
No structural changes are required on the React frontend side. Because `SIP.js` acts identically to a desk phone in the eyes of Asterisk, the incoming call triggers Asterisk to send an `INVITE` via WebSockets.

1. The customer dials the number.
2. Asterisk receives the call from Twilio.
3. Asterisk fires a WebSocket `INVITE` to the browser (`SIP.js`).
4. The `sipIncomingCall` state in `ChatWorkspace.jsx` catches the event, rendering the **"Incoming Telephony Call"** visual dialog.
5. The agent clicks "Answer", triggering `getUserMedia()` to capture the mic and natively bridging audio.
