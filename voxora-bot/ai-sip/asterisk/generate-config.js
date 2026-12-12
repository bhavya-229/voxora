const fs = require("fs");
const path = require("path");
const https = require("https");

function getPublicIp() {
    return new Promise((resolve) => {
        https.get("https://api.ipify.org", (res) => {
            let data = "";
            res.on("data", (chunk) => {
                data += chunk;
            });
            res.on("end", () => {
                resolve(data.trim());
            });
        }).on("error", (err) => {
            console.warn("Could not fetch public IP dynamically:", err.message);
            resolve(null);
        });
    });
}

async function generateConfig() {
    // Read .env from project root
    const envPath = path.join(__dirname, "../.env");
    const envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
    const processEnv = {};

    envContent.split("\n").forEach((line) => {
        const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
        if (match) {
            let value = match[2].trim();
            if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
            if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
            processEnv[match[1]] = value;
        }
    });

    const sipUsername = processEnv.SIP_USERNAME || "ai09";
    const sipPassword = processEnv.SIP_PASSWORD || "@5224";
    const sipDomain = processEnv.SIP_DOMAIN || "sip.linphone.org";
    const ariUsername = processEnv.ARI_USERNAME || "ai";
    const ariPassword = processEnv.ARI_PASSWORD || "passwd123";
    const ariApp = processEnv.ARI_APP || "-ai";

    console.log("Detecting public IP for Asterisk NAT configuration...");
    const publicIp = await getPublicIp() || "27.60.22.1";
    console.log(`- Resolved Public IP: ${publicIp}`);

    console.log("Generating Asterisk configuration files...");

    const configDir = path.join(__dirname, "config");
    if (!fs.existsSync(configDir)) {
        fs.mkdirSync(configDir, { recursive: true });
    }

    // Write http.conf
    fs.writeFileSync(
        path.join(configDir, "http.conf"),
        `[general]\nenabled=yes\nbindaddr=0.0.0.0\nbindport=8088\n`
    );

    // Write ari.conf
    fs.writeFileSync(
        path.join(configDir, "ari.conf"),
        `[general]\nenabled=yes\npretty=yes\n\n[${ariUsername}]\ntype=user\nread_only=no\npassword=${ariPassword}\n`
    );

    // Write rtp.conf
    fs.writeFileSync(
        path.join(configDir, "rtp.conf"),
        `[general]\nrtpstart=10000\nrtpend=10050\n`
    );

    // Write extensions.conf
    fs.writeFileSync(
        path.join(configDir, "extensions.conf"),
        `[general]\nstatic=yes\nwriteprotect=no\n\n[default]\nexten => transfer,1,NoOp(Transferring caller to human support)\nsame => n,Answer()\nsame => n,Playback(auth-thankyou)\nsame => n,Hangup()\n\nexten => _.,1,NoOp(Incoming call to  AI via SIP)\nsame => n,Set(JITTERBUFFER(adaptive)=default)\nsame => n,Set(CHANNEL(echo_canceller)=mg2)\nsame => n,Answer()\nsame => n,Stasis(${ariApp})\nsame => n,Hangup()\n`
    );

    // Write modules.conf
    fs.writeFileSync(
        path.join(configDir, "modules.conf"),
        `[modules]\nautoload=yes\npreload => res_pjsip.so\npreload => res_pjsip_session.so\n`
    );

    // Write pjsip.conf
    fs.writeFileSync(
        path.join(configDir, "pjsip.conf"),
        `[global]
type=global
keep_alive_interval=20

[transport-udp]
type=transport
protocol=udp
bind=0.0.0.0:5060
local_net=172.16.0.0/12
local_net=192.168.0.0/16
local_net=10.0.0.0/8
external_media_address=${publicIp}
external_signaling_address=${publicIp}

[transport-tcp]
type=transport
protocol=tcp
bind=0.0.0.0:5060
local_net=172.16.0.0/12
local_net=192.168.0.0/16
local_net=10.0.0.0/8
external_media_address=${publicIp}
external_signaling_address=${publicIp}

[linphone-reg]
type=registration
transport=transport-tcp
outbound_auth=linphone-auth
server_uri=sip:${sipDomain};transport=tcp
client_uri=sip:${sipUsername}@${sipDomain};transport=tcp
contact_user=${sipUsername}
retry_interval=60
expiration=90

[linphone-auth]
type=auth
auth_type=userpass
username=${sipUsername}
password=${sipPassword}
realm=${sipDomain}
supported_algorithms_uac=SHA-256,MD5
supported_algorithms_uas=SHA-256,MD5

[linphone-endpoint]
type=endpoint
transport=transport-tcp
context=default
disallow=all
allow=ulaw,alaw,g722,slin,opus,gsm
outbound_auth=linphone-auth
aors=linphone-aor
force_rport=yes
rtp_symmetric=yes
rewrite_contact=yes
ice_support=no

[linphone-aor]
type=aor
contact=sip:${sipDomain}

[linphone-identify]
type=identify
endpoint=linphone-endpoint
match=${sipDomain}

[gsm-gateway-aor]
type=aor
max_contacts=1

[gsm-gateway-auth]
type=auth
auth_type=userpass
username=gsm
password=GsmPassword2026

[gsm-gateway-endpoint]
type=endpoint
transport=transport-tcp
context=default
disallow=all
allow=ulaw,alaw,g722,slin,opus,gsm
auth=gsm-gateway-auth
aors=gsm-gateway-aor
force_rport=yes
rtp_symmetric=yes
rewrite_contact=yes
ice_support=no

[ai-client]
type=aor
max_contacts=5

[ai-client-auth]
type=auth
auth_type=userpass
username=ai-client
password=passwd123

[ai-client]
type=endpoint
transport=transport-udp
context=default
disallow=all
allow=ulaw,alaw,g722,slin,opus,gsm
auth=ai-client-auth
aors=ai-client
force_rport=yes
rtp_symmetric=yes
rewrite_contact=yes
ice_support=no

[ai-client-2]
type=aor
max_contacts=5

[ai-client-2-auth]
type=auth
auth_type=userpass
username=ai-client-2
password=passwd456

[ai-client-2]
type=endpoint
transport=transport-udp
context=default
disallow=all
allow=ulaw,alaw,g722,slin,opus,gsm
auth=ai-client-2-auth
aors=ai-client-2
force_rport=yes
rtp_symmetric=yes
rewrite_contact=yes
ice_support=no

[ai-client-3]
type=aor
max_contacts=5

[ai-client-3-auth]
type=auth
auth_type=userpass
username=ai-client-3
password=passwd789

[ai-client-3]
type=endpoint
transport=transport-udp
context=default
disallow=all
allow=ulaw,alaw,g722,slin,opus,gsm
auth=ai-client-3-auth
aors=ai-client-3
force_rport=yes
rtp_symmetric=yes
rewrite_contact=yes
ice_support=no
`
    );

    console.log("Asterisk configuration files generated in voice/asterisk/config!");
}

generateConfig();
