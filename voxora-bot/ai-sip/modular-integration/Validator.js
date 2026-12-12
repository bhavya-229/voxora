const net = require("net");

/**
 * Validates Asterisk IP/port reachability via a lightweight TCP connection check.
 * @param {Object} config
 * @param {string} config.ip
 * @param {number|string} config.port
 * @param {number} [config.timeout]
 * @returns {Promise<boolean>}
 */
async function validateAsteriskConfig({ ip, port, timeout = 3000 }) {
    if (!ip || !port) {
        console.error("[VALIDATOR] Invalid configuration: Asterisk IP or port is missing.");
        return false;
    }

    const parsedPort = parseInt(port, 10);
    if (isNaN(parsedPort) || parsedPort <= 0 || parsedPort > 65535) {
        console.error(`[VALIDATOR] Invalid port number: ${port}`);
        return false;
    }

    return new Promise((resolve) => {
        const socket = new net.Socket();
        let connected = false;

        socket.setTimeout(timeout);

        socket.on("connect", () => {
            connected = true;
            console.log(`[VALIDATOR] Successfully reached Asterisk server at ${ip}:${port}`);
            socket.destroy();
        });

        socket.on("timeout", () => {
            console.error(`[VALIDATOR] Timeout connecting to Asterisk server at ${ip}:${port}`);
            socket.destroy();
        });

        socket.on("error", (err) => {
            console.error(`[VALIDATOR] Error connecting to Asterisk server at ${ip}:${port} - ${err.message}`);
            socket.destroy();
        });

        socket.on("close", () => {
            resolve(connected);
        });

        socket.connect(parsedPort, ip);
    });
}

module.exports = {
    validateAsteriskConfig
};
