# Project 2: Asterisk Server

The Asterisk Server acts as the core PBX and RTP routing engine. It receives calls from the telephony layer and routes the audio stream to the AI Voice Gateway.

## Getting Started

### 1. Generate Configurations
Run the configuration generator from the project root to create the Asterisk configuration files based on the `.env` settings:
```bash
node voice/asterisk/generate-config.js
```
This generates:
- `ari.conf` (credentials for ARI endpoint connection)
- `extensions.conf` (dialplan forwarding calls to the Stasis app `-ai`)
- `http.conf` (enables ARI web port)
- `pjsip.conf` (SIP trunks/endpoints and transport configuration)
- `rtp.conf` (RTP media port ranges)
- `modules.conf` (loads pjsip core modules)

### 2. Run Asterisk in Docker
Execute the following docker run command to launch Asterisk:
```bash
docker run --name -asterisk -d \
  -p 8088:8088 \
  -p 5060:5060/udp \
  -p 5060:5060/tcp \
  -p 10000-10050:10000-10050/udp \
  -v ./voice/asterisk/config:/etc/asterisk \
  andrius/asterisk:latest
```

To stop Asterisk:
```bash
docker rm -f -asterisk
```
