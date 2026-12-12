# LiveChat Agent App: Background & Teams-like Calling Notification Architecture

To receive alerts when the app is in the background or closed (killed by the OS), and to simulate a full-screen, Teams-like incoming call screen (with Accept/Decline buttons), we must implement a push notification service combined with a Flutter call-kit plugin.

Here is the architectural design and implementation checklist.

---

## 1. Foreground vs. Background Lifecycle

```mermaid
graph TD
    A[App State] -->|Foreground| B[WebSocket is Active]
    A -->|Background / Killed| C[WebSocket is Suspended by OS]
    
    B -->|Event: new_session_awaiting| D[Local Notification Banner & Ringtone]
    
    C -->|Backend detects new session| E[Server triggers FCM / APNs Push]
    E -->|High-Priority Data Payload| F[OS Wakes App & triggers CallKit UI]
```

---

## 2. Setting up Background Push Notifications (FCM)

Because WebSockets disconnect when the app is closed, the backend server must send a push notification when a queue session becomes available.

### A. Backend Server Integration
1. The backend implements `firebase-admin` (Node.js SDK).
2. When a new queue session starts (in `new_session_awaiting` event):
   - The backend queries all active operators in that pool.
   - It sends a high-priority FCM payload:
     ```json
     {
       "to": "/topics/pool_voice_support",
       "priority": "high",
       "data": {
         "type": "incoming_call",
         "sessionId": "session-uuid",
         "customerName": "John Doe",
         "channel": "voice"
       }
     }
     ```

### B. Flutter App Integration
1. Add `firebase_core` and `firebase_messaging` to `pubspec.yaml`.
2. Configure Firebase in `android/app/google-services.json` and iOS APNs credentials.
3. Listen to background messages in `main.dart`:
   ```dart
   Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
     // Handle background data payloads here
     if (message.data['type'] == 'incoming_call') {
       // Trigger call-kit overlay UI
     }
   }
   ```

---

## 3. Simulating Call UI (Teams/WhatsApp Style Calling)

To display a full-screen calling interface with **Accept** and **Decline** buttons even when the screen is locked:

### A. Using `connectycube_flutter_call_kit`
This package integrates native Android ConnectionService and iOS CallKit (meaning calls look like native phone calls).

1. Add dependency to `pubspec.yaml`:
   ```yaml
   dependencies:
     connectycube_flutter_call_kit: ^2.3.0
   ```
2. Trigger the incoming call window when a voice queue payload arrives:
   ```dart
   void showCallNotification(String sessionId, String customerName) {
     CallEvent event = CallEvent(
       sessionId: sessionId,
       callType: 0, // 0 for audio
       callerId: 101,
       callerName: customerName,
       opponentsIds: {202},
     );
     ConnectycubeFcallKit.showCallNotification(event);
   }
   ```
3. Listen to action events (Accept / Reject):
   ```dart
   ConnectycubeFcallKit.onCallbackAction = (CallEvent event) {
     if (event.action == CallEventAction.ACCEPT) {
       // 1. Takeover session via API
       // 2. Open ChatRoomScreen
       // 3. Initiate WebRTC calling automatically
     } else if (event.action == CallEventAction.REJECT) {
       // Silence ringer locally
     }
   };
   ```

---

## 4. Text Message Popups (Foreground/Background)

- **Foreground Text Messages**: We use the standard `flutter_local_notifications` banner.
- **Background Text Messages**: When the backend receives a message from a customer in an active session, it sends a standard alert FCM notification. The OS automatically renders a message banner at the top, allowing the agent to tap it to resume the conversation.
