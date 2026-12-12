/**
 * Smoke Test Suite - Modular Voice-Chatbot Integration
 * This script runs automated unit and integration tests to verify that:
 * 1. Both  and Bhavy adapters conform to the common contract.
 * 2. Validator accurately validates and detects invalid Asterisk IP/ports.
 * 3. Both adapters parse and output the correct SSE event-stream formats.
 * 
 * Run using: node smoke_test.js
 */

const assert = require("assert");
const BaseAdapter = require("./modular-integration/BaseAdapter");
const Adapter = require("./modular-integration/Adapter");
const BhavyAdapter = require("./modular-integration/BhavyAdapter");
const GenericAdapter = require("./modular-integration/GenericAdapter");
const LiveBotAdapter = require("./modular-integration/LiveBotAdapter");
const { validateAsteriskConfig } = require("./modular-integration/Validator");

// Mock Express Response Object
function createMockResponse() {
    return {
        statusCode: 200,
        headers: {},
        chunks: [],
        ended: false,
        flushed: false,
        status(code) {
            this.statusCode = code;
            return this;
        },
        setHeader(name, value) {
            this.headers[name] = value;
            return this;
        },
        flushHeaders() {
            this.flushed = true;
        },
        write(chunk) {
            if (chunk instanceof Uint8Array) {
                this.chunks.push(new TextDecoder().decode(chunk));
            } else {
                this.chunks.push(chunk.toString());
            }
        },
        send(body) {
            this.sentBody = body;
            this.ended = true;
        },
        json(data) {
            this.sentJson = data;
            this.ended = true;
        },
        end() {
            this.ended = true;
        }
    };
}

// Simple test runner helper
async function runTest(name, fn) {
    try {
        await fn();
        console.log(`[PASS] ${name}`);
    } catch (err) {
        console.error(`[FAIL] ${name}`);
        console.error(err);
        process.exit(1);
    }
}

async function main() {
    console.log("======================================================================");
    console.log("RUNNING AUTOMATED SMOKE TESTS FOR MODULAR ADAPTER LAYER");
    console.log("======================================================================\n");

    // Test 1: Adapter Name Verification
    await runTest("Adapter returns correct module name", () => {
        const adapter = new Adapter();
        assert.strictEqual(adapter.getModuleName(), "");
    });

    await runTest("BhavyAdapter returns correct module name", () => {
        const adapter = new BhavyAdapter();
        assert.strictEqual(adapter.getModuleName(), "bhavy");
    });

    // Test 2: Asterisk IP and Port structural validation
    await runTest("Validator rejects invalid Asterisk port numbers", async () => {
        const resInvalidPort1 = await validateAsteriskConfig({ ip: "127.0.0.1", port: -1 });
        const resInvalidPort2 = await validateAsteriskConfig({ ip: "127.0.0.1", port: 999999 });
        const resInvalidPort3 = await validateAsteriskConfig({ ip: "127.0.0.1", port: "abc" });
        const resMissingIp = await validateAsteriskConfig({ ip: "", port: 8088 });

        assert.strictEqual(resInvalidPort1, false);
        assert.strictEqual(resInvalidPort2, false);
        assert.strictEqual(resInvalidPort3, false);
        assert.strictEqual(resMissingIp, false);
    });

    // Test 3:  Adapter SSE Forwarding (Piping)
    await runTest("Adapter correctly pipes SSE streams from backend", async () => {
        const adapter = new Adapter();
        
        // Mock global fetch
        const originalFetch = global.fetch;
        global.fetch = async (url, options) => {
            return {
                ok: true,
                body: {
                    getReader() {
                        let step = 0;
                        return {
                            async read() {
                                if (step === 0) {
                                    step++;
                                    return { done: false, value: new TextEncoder().encode("event: sentence\ndata: {\"text\":\"Hello \",\"languageCode\":\"en-IN\"}\n\n") };
                                } else if (step === 1) {
                                    step++;
                                    return { done: false, value: new TextEncoder().encode("event: done\ndata: {\"fullText\":\"Hello \"}\n\n") };
                                }
                                return { done: true, value: undefined };
                            }
                        };
                    }
                }
            };
        };

        const res = createMockResponse();
        await adapter.handleVoiceRequest({ callId: "test-call", text: "hi", languageCode: "en-IN" }, res);

        // Restore fetch
        global.fetch = originalFetch;

        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.headers["Content-Type"], "text/event-stream");
        assert.strictEqual(res.ended, true);
        assert.strictEqual(res.chunks.length, 2);
        assert.ok(res.chunks[0].includes("Hello "));
        assert.ok(res.chunks[1].includes("done"));
    });

    // Test 4: Bhavy Adapter JSON-to-SSE translation
    await runTest("BhavyAdapter correctly translates single JSON response to SSE stream", async () => {
        const adapter = new BhavyAdapter();

        // Mock global fetch
        const originalFetch = global.fetch;
        global.fetch = async (url, options) => {
            return {
                ok: true,
                json: async () => ({
                    text: "Hello Bhavy. How are you today? Let's check.",
                    category: "greeting",
                    provider: "mock",
                    language: "en-IN"
                })
            };
        };

        const res = createMockResponse();
        await adapter.handleVoiceRequest({ callId: "test-call", text: "hello", languageCode: "en-IN" }, res);

        // Restore fetch
        global.fetch = originalFetch;

        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.headers["Content-Type"], "text/event-stream");
        assert.strictEqual(res.ended, true);

        // Should have split into 3 sentences:
        // 1. "Hello Bhavy."
        // 2. "How are you today?"
        // 3. "Let's check."
        // And one "done" event = 4 total chunks
        assert.strictEqual(res.chunks.length, 4);
        
        assert.ok(res.chunks[0].includes("Hello Bhavy."));
        assert.ok(res.chunks[0].includes("event: sentence"));
        
        assert.ok(res.chunks[1].includes("How are you today?"));
        assert.ok(res.chunks[1].includes("event: sentence"));
        
        assert.ok(res.chunks[2].includes("Let's check."));
        assert.ok(res.chunks[2].includes("event: sentence"));

        assert.ok(res.chunks[3].includes("event: done"));
        assert.ok(res.chunks[3].includes("Hello Bhavy. How are you today? Let's check."));
    });

    // Test 5: Generic Adapter Configuration & SSE Forwarding
    await runTest("GenericAdapter resolves default URLs and env custom ports correctly", () => {
        // Test default url formatting
        const genericBot = new GenericAdapter("temp-bot");
        assert.strictEqual(genericBot.getModuleName(), "temp-bot");
        assert.strictEqual(genericBot.moduleUrl, "http://temp-bot:5003");

        // Test custom port from environment
        process.env.TEMP_BOT_PORT = "25000";
        const customPortBot = new GenericAdapter("temp-bot");
        assert.strictEqual(customPortBot.moduleUrl, "http://temp-bot:25000");
        delete process.env.TEMP_BOT_PORT;

        // Test custom URL override from environment
        process.env.TEMP_BOT_MODULE_URL = "http://my-domain.net/subpath";
        const customUrlBot = new GenericAdapter("temp-bot");
        assert.strictEqual(customUrlBot.moduleUrl, "http://my-domain.net/subpath");
        delete process.env.TEMP_BOT_MODULE_URL;
    });

    await runTest("GenericAdapter correctly pipes SSE streams from backend", async () => {
        const adapter = new GenericAdapter("test-agent");
        
        // Mock global fetch
        const originalFetch = global.fetch;
        global.fetch = async (url, options) => {
            return {
                ok: true,
                body: {
                    getReader() {
                        let step = 0;
                        return {
                            async read() {
                                if (step === 0) {
                                    step++;
                                    return { done: false, value: new TextEncoder().encode("event: sentence\ndata: {\"text\":\"Hello Custom Agent\",\"languageCode\":\"en-IN\"}\n\n") };
                                } else if (step === 1) {
                                    step++;
                                    return { done: false, value: new TextEncoder().encode("event: done\ndata: {\"fullText\":\"Hello Custom Agent\"}\n\n") };
                                }
                                return { done: true, value: undefined };
                            }
                        };
                    }
                }
            };
        };

        const res = createMockResponse();
        await adapter.handleVoiceRequest({ callId: "test-call", text: "hi", languageCode: "en-IN" }, res);

        // Restore fetch
        global.fetch = originalFetch;

        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.headers["Content-Type"], "text/event-stream");
        assert.strictEqual(res.ended, true);
        assert.strictEqual(res.chunks.length, 2);
        assert.ok(res.chunks[0].includes("Hello Custom Agent"));
        assert.ok(res.chunks[1].includes("done"));
    });

    // Test 6: LiveBotAdapter name verification
    await runTest("LiveBotAdapter returns correct module name", () => {
        const adapter = new LiveBotAdapter();
        assert.strictEqual(adapter.getModuleName(), "livebot");
    });

    // Test 7: LiveBotAdapter voice request handling (normal reply)
    await runTest("LiveBotAdapter correctly handles voice request and parses response to SSE", async () => {
        const adapter = new LiveBotAdapter();
        adapter.sessionsMap.set("test-call", "livebot-session-123");

        const originalFetch = global.fetch;
        global.fetch = async (url, options) => {
            return {
                ok: true,
                json: async () => ({
                    success: true,
                    botMessages: [
                        { role: "bot", content: "Hello User. Welcome to LiveBot." }
                    ],
                    liveChatRedirect: false
                })
            };
        };

        const res = createMockResponse();
        await adapter.handleVoiceRequest({ callId: "test-call", text: "hello", languageCode: "en-IN" }, res);

        global.fetch = originalFetch;

        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.headers["Content-Type"], "text/event-stream");
        assert.strictEqual(res.ended, true);
        assert.strictEqual(res.chunks.length, 3); // 2 sentence events + 1 done event
        assert.ok(res.chunks[0].includes("Hello User."));
        assert.ok(res.chunks[0].includes("event: sentence"));
        assert.ok(res.chunks[1].includes("Welcome to LiveBot."));
        assert.ok(res.chunks[1].includes("event: sentence"));
        assert.ok(res.chunks[2].includes("event: done"));
    });

    // Test 8: LiveBotAdapter call transfer interception
    await runTest("LiveBotAdapter redirects call when liveChatRedirect is true", async () => {
        const adapter = new LiveBotAdapter();
        adapter.sessionsMap.set("test-call", "livebot-session-123");

        const originalFetch = global.fetch;
        global.fetch = async (url, options) => {
            return {
                ok: true,
                json: async () => ({
                    success: true,
                    botMessages: [],
                    liveChatRedirect: true
                })
            };
        };

        const res = createMockResponse();
        await adapter.handleVoiceRequest({ callId: "test-call", text: "agent please", languageCode: "en-IN" }, res);

        global.fetch = originalFetch;

        assert.strictEqual(res.statusCode, 200);
        assert.strictEqual(res.headers["Content-Type"], "text/event-stream");
        assert.strictEqual(res.ended, true);
        assert.strictEqual(res.chunks.length, 2); // 1 transfer sentence event + 1 done event
        assert.ok(res.chunks[0].includes("[TRANSFER]"));
        assert.ok(res.chunks[1].includes("[TRANSFER]"));
    });

    console.log("\n======================================================================");
    console.log("ALL SMOKE TESTS PASSED SUCCESSFULLY!");
    console.log("======================================================================");
}

main().catch(err => {
    console.error("Test execution failed:", err);
    process.exit(1);
});
