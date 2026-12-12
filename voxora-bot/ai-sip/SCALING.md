# Horizontal Scaling Guide -  AI Multi-Call SIP System

This document outlines the architectural blueprint and configurations needed to scale the Asterisk & Node.js AI telephony system to handle thousands of concurrent calls across multiple server nodes.

---

## 1. Architecture Overview

To scale horizontally, we decouple the components into dedicated scaling layers:

```
                      [ Public SIP Callers ]
                                |
                        [ SIP Load Balancer ]
                       (Kamailio or OpenSIPS)
                                |
         +----------------------+----------------------+
         |                                             |
  [ Asterisk Node 1 ]                           [ Asterisk Node 2 ]
(ARI on local ws:8088)                        (ARI on local ws:8088)
         |                                             |
[ Node.js Backend 1 ]                         [ Node.js Backend 2 ]
  (Express & SSE API)                           (Express & SSE API)
         |                                             |
         +------------------+--------------------------+
                            |
                     [ Redis Cluster ]
                     (Pub/Sub & State)
                            |
                   [ MongoDB Cluster ]
                       (Call Logs)
```

---

## 2. SIP Load Balancing Layer (Kamailio)

Deploy **Kamailio** as a stateless front-end SIP proxy to distribute incoming calls across your Asterisk nodes.

### Sample Kamailio Routing Logic (`kamailio.cfg`)
```sip
route[DISPATCH] {
    # Distribute call load statefully to Asterisk pool
    if (!ds_select_dst("1", "4")) {
        send_reply("500", "No Asterisk Nodes Available");
        exit;
    }
    t_relay();
}
```

---

## 3. Telephony Nodes (Asterisk Replicas)

* Each Asterisk instance runs inside its own Docker container or virtual machine.
* Configure each Asterisk replica to expose unique RTP port ranges to avoid NAT port clashes:
  * Instance 1: UDP `10000-10100`
  * Instance 2: UDP `10100-10200`
* All Asterisk instances connect to the shared SIP registry and register under their unique node IPs.

---

## 4. Shared State and SSE Orchestration (Redis & Node.js)

Since a caller might connect to Asterisk Node A (handling the call on Node.js Server A), but the dashboard web browser is connected to Node.js Server B, we must coordinate real-time events.

### Redis Pub/Sub Sync implementation
We use Redis to broadcast events (`call_started`, `transcript_added`, `call_ended`) across all backend instances:

```javascript
const redis = require("redis");
const pub = redis.createClient({ url: process.env.REDIS_URL });
const sub = pub.duplicate();

// Broadcast event to Redis
function broadcastEvent(type, data) {
    pub.publish("telephony_events", JSON.stringify({ type, data }));
}

// Listen for events on all instances to stream to active SSE clients
sub.subscribe("telephony_events", (message) => {
    const { type, data } = JSON.parse(message);
    sseClients.forEach(res => {
        sendEventToClient(res, type, data);
    });
});
```

---

## 5. Shared Database (MongoDB Sharding)

Use a sharded MongoDB cluster to store calls and transcripts.
* **Shard Key**: `callId` (hashed) or `startTime` (ranged) to spread database writes evenly across database shards.

---

## 6. Docker & Kubernetes Orchestration

Deploy Asterisk as a **StatefulSet** in Kubernetes so each pod gets a stable network identity and fixed public IP mapping for SIP signaling and RTP media.
