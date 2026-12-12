const prisma = require('../lib/prisma');

async function logLlmUsage(agentId, userId, provider, model, usage) {
    if (!usage) return;
    try {
        const promptTokens = usage.prompt_tokens || usage.input_tokens || 0;
        const completionTokens = usage.completion_tokens || usage.output_tokens || 0;
        const totalTokens = usage.total_tokens || (promptTokens + completionTokens) || 0;

        // Cost estimation based on provider per 1K tokens
        let inputRate = 0.0006;  // Groq Llama3
        let outputRate = 0.0009; // Groq Llama3
        if (provider === 'openai') {
            inputRate = 0.0015;
            outputRate = 0.0020;
        } else if (provider === 'anthropic') {
            inputRate = 0.0030;
            outputRate = 0.0150;
        } else if (provider === 'gemini') {
            inputRate = 0.000075;
            outputRate = 0.0003;
        } else if (provider === 'mistral') {
            inputRate = 0.0002;
            outputRate = 0.0006;
        }

        const cost = ((promptTokens / 1000) * inputRate) + ((completionTokens / 1000) * outputRate);

        await prisma.llmLog.create({
            data: {
                agentId: agentId || null,
                userId: userId || null,
                provider: provider,
                model: model,
                promptTokens: promptTokens,
                completionTokens: completionTokens,
                totalTokens: totalTokens,
                cost: cost
            }
        });
    } catch (err) {
        console.error('[llmService] Error saving LLM log:', err);
    }
}

async function callGroq(messages, config = {}) {
    // Ensure messages is in standard OpenAI format
    let formattedMessages = Array.isArray(messages) ? messages : [];
    if (typeof messages === 'string') {
        formattedMessages = [{ role: 'user', content: messages }];
    }

    // 1. Resolve user ID from agentId if not provided directly
    let userId = config.userId;
    if (!userId && config.agentId) {
        try {
            const agent = await prisma.agent.findUnique({
                where: { id: config.agentId },
                select: { createdById: true }
            });
            if (agent) {
                userId = agent.createdById;
            }
        } catch (err) {
            console.error('[llmService] Error fetching agent owner:', err);
        }
    }

    // 2. Resolve Model and API Key from database if configured (skip if this is a fallback retry)
    let customModel = null;
    if (userId && config.model && !config._isGeminiFallback) {
        try {
            customModel = await prisma.managedModel.findFirst({
                where: {
                    userId: userId,
                    name: config.model,
                    status: 'active'
                },
                include: { apiKey: true }
            });
            if (!customModel) {
                // Try by modelId too
                customModel = await prisma.managedModel.findFirst({
                    where: {
                        userId: userId,
                        modelId: config.model,
                        status: 'active'
                    },
                    include: { apiKey: true }
                });
            }
        } catch (err) {
            console.error('[llmService] Error looking up custom model:', err);
        }
    }

    // 3. Determine Provider and API Key
    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    const groqKey = process.env.GROQ_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;
    const anthropicKey = process.env.ANTHROPIC_API_KEY;
    const mistralKey = process.env.MISTRAL_API_KEY;

    // Default to gemini-flash-lite-latest (1500 req/day quota) on Gemini Free Tier
    let provider = geminiKey ? 'gemini' : 'groq';
    let model = config.model || (geminiKey ? 'gemini-flash-lite-latest' : 'llama-3.1-8b-instant');
    let apiKey = geminiKey || groqKey;

    if (customModel && !config._isGeminiFallback) {
        provider = customModel.provider.toLowerCase();
        model = customModel.modelId;
        if (customModel.apiKey && customModel.apiKey.value) {
            apiKey = customModel.apiKey.value;
        }
    } else {
        // Automatic mapping based on model prefix
        const lowerModel = (model || '').toLowerCase();
        if (lowerModel.includes('gpt-') || lowerModel.includes('openai')) {
            provider = 'openai';
            apiKey = openaiKey;
        } else if (lowerModel.includes('claude') || lowerModel.includes('anthropic')) {
            provider = 'anthropic';
            apiKey = anthropicKey;
        } else if (lowerModel.includes('gemini') || lowerModel.includes('google')) {
            provider = 'gemini';
            apiKey = geminiKey;
        } else if (lowerModel.includes('mistral')) {
            provider = 'mistral';
            apiKey = mistralKey;
        } else if (lowerModel.includes('ollama') || lowerModel.includes('localhost') || lowerModel.includes('llama3.2')) {
            provider = 'ollama';
        } else if (lowerModel.includes('llama') || lowerModel.includes('groq') || lowerModel.includes('floatgpt')) {
            if (geminiKey) {
                provider = 'gemini';
                apiKey = geminiKey;
                model = 'gemini-flash-lite-latest';
            } else {
                provider = 'groq';
                apiKey = groqKey;
            }
        }
    }

    // Model normalization for Gemini
    if (provider === 'gemini') {
        if (!apiKey && geminiKey) apiKey = geminiKey;
        const lowerM = (model || '').toLowerCase();
        // If empty, obsolete Groq model, or deprecated 2.5/2.0/1.5 names, normalize to gemini-flash-lite-latest
        if (!model || lowerM.includes('llama') || lowerM.includes('2.5') || lowerM.includes('2.0') || lowerM.includes('1.5') || lowerM.includes('floatgpt') || lowerM === 'gemini') {
            model = config._isGeminiFallback ? (config.model || 'gemini-flash-lite-latest') : 'gemini-flash-lite-latest';
        }
    }

    console.log(`[llmService] Invoking model: ${model} via Provider: ${provider}`);

    // Map model names for Groq if using default/fallback Groq setup
    if (provider === 'groq' && !customModel) {
        if (model.includes('llama3-8b') || model.includes('8b')) model = 'llama-3.1-8b-instant';
        else if (model.includes('llama3-70b') || model.includes('70b') || model.includes('24b')) model = 'llama-3.3-70b-versatile';
    }

    const temperature = config.temperature ?? 0.15;
    const maxTokens = config.maxTokens ?? 200;

    let stop = undefined;
    if (config.stopSequences) {
        if (Array.isArray(config.stopSequences)) {
            stop = config.stopSequences.filter(Boolean);
        } else if (typeof config.stopSequences === 'string' && config.stopSequences.trim()) {
            stop = config.stopSequences.split(/[,\n\r]+/)
                .map(s => s.trim())
                .filter(Boolean)
                .map(s => s
                    .replace(/\\n/g, '\n')
                    .replace(/\\r/g, '\r')
                    .replace(/\\t/g, '\t')
                )
                .filter(Boolean);
        }
        if (stop && stop.length === 0) stop = undefined;
    }

    // 4. API Request Construction per Provider
    try {
        if (provider === 'groq') {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000);
            
            const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    messages: formattedMessages,
                    model: model,
                    temperature: temperature,
                    max_tokens: maxTokens,
                    stop: stop,
                    response_format: config.jsonMode ? { type: "json_object" } : undefined
                }),
                signal: controller.signal
            });
            clearTimeout(timeoutId);

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Groq API returned error: ${response.status} - ${errText}`);
            }
            const data = await response.json();
            // log usage asynchronously
            logLlmUsage(config.agentId, userId, 'groq', model, data.usage);
            return data.choices[0]?.message?.content || "";

        } else if (provider === 'openai') {
            const response = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    messages: formattedMessages,
                    model: model,
                    temperature: temperature,
                    max_tokens: maxTokens,
                    stop: stop,
                    response_format: config.jsonMode ? { type: "json_object" } : undefined
                })
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`OpenAI API returned error: ${response.status} - ${errText}`);
            }
            const data = await response.json();
            // log usage asynchronously
            logLlmUsage(config.agentId, userId, 'openai', model, data.usage);
            return data.choices[0]?.message?.content || "";

        } else if (provider === 'anthropic') {
            // Anthropic Messages API
            const systemMsg = formattedMessages.find(m => m.role === 'system')?.content || '';
            const userAndAssistantMsgs = formattedMessages.filter(m => m.role !== 'system').map(m => ({
                role: m.role === 'assistant' ? 'assistant' : 'user',
                content: m.content
            }));

            const response = await fetch('https://api.anthropic.com/v1/messages', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': apiKey,
                    'anthropic-version': '2023-06-01'
                },
                body: JSON.stringify({
                    model: model,
                    max_tokens: maxTokens,
                    temperature: temperature,
                    system: systemMsg,
                    messages: userAndAssistantMsgs,
                    stop_sequences: stop
                })
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Anthropic API returned error: ${response.status} - ${errText}`);
            }
            const data = await response.json();
            // log usage asynchronously
            logLlmUsage(config.agentId, userId, 'anthropic', model, data.usage);
            return data.content[0]?.text || "";

        } else if (provider === 'gemini') {
            // Google Gemini API using OpenAI compatibility layer
            let messagesToSend = formattedMessages;
            
            // If messages only contain system message, Gemini's OpenAI translation layer fails
            // because system messages map to systemInstruction and leaves 'contents' empty.
            if (formattedMessages.length === 1 && formattedMessages[0].role === 'system') {
                messagesToSend = [{ role: 'user', content: formattedMessages[0].content }];
            } else if (formattedMessages.length > 0 && !formattedMessages.some(m => m.role === 'user')) {
                // If there's no user message, append a dummy user message to satisfy Gemini API requirements
                messagesToSend = [...formattedMessages, { role: 'user', content: 'Continue' }];
            }

            const bodyPayload = {
                messages: messagesToSend,
                model: model || 'gemini-flash-lite-latest',
                temperature: temperature,
                max_tokens: maxTokens,
                stop: stop
            };
            if (config.jsonMode) {
                bodyPayload.response_format = { type: "json_object" };
            }

            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify(bodyPayload)
            });

            if (!response.ok) {
                const errText = await response.text();
                // If 503 (high demand) or 429 (rate limit / daily quota exceeded on preview models), auto failover to production gemini-flash-lite-latest
                if ((response.status === 503 || response.status === 429) && model !== 'gemini-flash-lite-latest' && !config._isGeminiFallback) {
                    console.warn(`[llmService] Gemini model ${model} returned ${response.status}. Automatically failing over to gemini-flash-lite-latest...`);
                    return await callGroq(messages, {
                        ...config,
                        model: 'gemini-flash-lite-latest',
                        provider: 'gemini',
                        _isGeminiFallback: true
                    });
                }
                throw new Error(`Gemini API returned error: ${response.status} - ${errText}`);
            }
            const data = await response.json();
            // log usage asynchronously
            logLlmUsage(config.agentId, userId, 'gemini', model, data.usage);
            return data.choices[0]?.message?.content || "";

        } else if (provider === 'mistral') {
            const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    messages: formattedMessages,
                    model: model,
                    temperature: temperature,
                    max_tokens: maxTokens,
                    stop: stop,
                    response_format: config.jsonMode ? { type: "json_object" } : undefined
                })
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Mistral API returned error: ${response.status} - ${errText}`);
            }
            const data = await response.json();
            // log usage asynchronously
            logLlmUsage(config.agentId, userId, 'mistral', model, data.usage);
            return data.choices[0]?.message?.content || "";

        } else {
            const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
            const ollamaUrl = `${OLLAMA_BASE_URL}/api/generate`;
            // Construct a flat prompt from messages
            const flatPrompt = formattedMessages.map(m => `${m.role === 'system' ? 'System Instruction' : m.role}: ${m.content}`).join('\n') + '\nassistant:';
            const response = await fetch(ollamaUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: model || 'llama3.2:3b',
                    prompt: flatPrompt,
                    stream: false,
                    options: {
                        temperature: temperature,
                        num_predict: maxTokens,
                        stop: stop
                    }
                })
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Local Ollama service offline or error: ${response.status} - ${errText}`);
            }
            const data = await response.json();
            return data.response ? data.response.trim() : "";
        }
    } catch (error) {
        console.error(`[llmService] Execution error for provider ${provider}:`, error.message || error);
        if (provider !== 'gemini' && (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)) {
            console.log(`[llmService] Automatically falling back to Gemini (gemini-flash-lite-latest)...`);
            try {
                return await callGroq(messages, {
                    ...config,
                    model: 'gemini-flash-lite-latest',
                    provider: 'gemini',
                    _isGeminiFallback: true
                });
            } catch (fallbackErr) {
                console.error(`[llmService] Fallback to Gemini failed:`, fallbackErr.message || fallbackErr);
            }
        }
        throw error;
    }
}

module.exports = {
    callGroq
};
