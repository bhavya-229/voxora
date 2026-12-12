class BaseAdapter {
    /**
     * Get the name of the active module.
     * @returns {string}
     */
    getModuleName() {
        throw new Error("getModuleName() must be implemented");
    }

    /**
     * Validate that the Asterisk server is reachable at the given IP and port.
     * @param {Object} config
     * @param {string} config.ip
     * @param {number|string} config.port
     * @returns {Promise<boolean>} Resolves to true if reachable, false otherwise.
     */
    async validateAsteriskConfig({ ip, port }) {
        throw new Error("validateAsteriskConfig() must be implemented");
    }

    /**
     * Check if the underlying chatbot service is healthy and reachable.
     * @returns {Promise<boolean>}
     */
    async getHealthStatus() {
        throw new Error("getHealthStatus() must be implemented");
    }

    /**
     * Handle a streaming voice chat request from the gateway.
     * @param {Object} request - The request payload containing { callId, text, languageCode }.
     * @param {Object} res - The Express response object to stream SSE data to.
     */
    async handleVoiceRequest(request, res) {
        throw new Error("handleVoiceRequest() must be implemented");
    }

    /**
     * Callback hook when a call starts.
     * @param {Object} callContext - Call details from gateway.
     */
    async handleCallStart(callContext) {
        // Optional hook, default to no-op
    }

    /**
     * Callback hook when a call ends.
     * @param {Object} callContext - Call details from gateway.
     */
    async handleCallEnd(callContext) {
        // Optional hook, default to no-op
    }
}

module.exports = BaseAdapter;
