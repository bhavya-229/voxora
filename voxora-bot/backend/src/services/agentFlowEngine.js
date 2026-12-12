const prisma = require('../lib/prisma');
const { callGroq } = require('./llmService');
const qdrantService = require('./qdrantService');
const { executeWebhook } = require('./webhookExecutionService');
const { executeEmail } = require('./emailExecutionService');
const { deductChatSession } = require('./billingService');
/**
 * Register any new variables discovered during execution that are not in the database.
 */
async function syncDiscoveredVariables(agentId, variables) {
    if (!variables || typeof variables !== 'object') return;
    try {
        const existingVars = await prisma.agentVariable.findMany({
            where: { agentId },
            select: { name: true }
        });
        const existingNames = new Set(existingVars.map(v => v.name));

        const newNames = Object.keys(variables).filter(name => {
            return !existingNames.has(name) && 
                   !name.startsWith('sys_') && 
                   !name.startsWith('_') &&
                   /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name);
        });

        if (newNames.length > 0) {
            const dataToInsert = newNames.map(name => {
                const val = variables[name];
                let type = 'string';
                if (typeof val === 'number') type = 'number';
                else if (typeof val === 'boolean') type = 'boolean';
                else if (typeof val === 'object' && val !== null) type = 'json';
                return {
                    agentId,
                    name,
                    type,
                    value: ''
                };
            });

            for (const data of dataToInsert) {
                await prisma.agentVariable.create({ data }).catch(() => {});
            }
        }
    } catch (err) {
        console.error('[syncDiscoveredVariables error]', err);
    }
}

async function saveAndEmitMessage(sessionId, content, nodeId, role = 'bot') {
    const message = await prisma.chatMessage.create({
        data: {
            sessionId,
            role: role,
            content: content || '',
            nodeId: nodeId || null
        }
    });

    try {
        const { sendWhatsAppReplyIfWhatsAppSession } = require('../utils/whatsappHelper');
        await sendWhatsAppReplyIfWhatsAppSession(sessionId, content || '', role);
    } catch (err) {
        console.error('[agentFlowEngine] Failed to dispatch WhatsApp message:', err);
    }

    if (global.io) {
        global.io.to(sessionId).emit('incoming_chat_message', {
            id: message.id,
            role: role,
            content: message.content,
            sent_at: message.sentAt || new Date().toISOString()
        });
    }
    return message;
}


/**
 * Replace variables like {{sys_first_name}} in text with actual values
 */
function interpolateVariables(text, variables) {
    let result = text || '';
    if (!variables) return result;
    
    return result.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
        const trimmedPath = path.trim();
        const parts = trimmedPath.split('.');
        let current = variables;
        for (const part of parts) {
            if (current === null || current === undefined) {
                return '';
            }
            if (typeof current === 'string') {
                try {
                    current = JSON.parse(current);
                } catch (e) {
                    return '';
                }
            }
            current = current[part];
        }
        
        if (current === null || current === undefined) {
            return '';
        }
        if (typeof current === 'object') {
            return JSON.stringify(current);
        }
        return String(current);
    });
}


/**
 * Apply formatting (concise, bulleted, step-by-step) to static prompt responses
 */
function applyStaticFormatting(text, style) {
    if (!text) return "";
    if (!style) return text;

    const trimmed = text.trim();
    if (style === 'concise') {
        return trimmed;
    }
    if (style === 'bulleted') {
        const lines = trimmed.split('\n').map(line => line.trim()).filter(Boolean);
        if (lines.length === 0) return text;
        return lines.map(line => {
            if (/^[•\-\*\d+\.]/.test(line)) {
                return line;
            }
            return `• ${line}`;
        }).join('\n');
    }
    if (style === 'step_by_step') {
        const lines = trimmed.split('\n').map(line => line.trim()).filter(Boolean);
        if (lines.length === 0) return text;
        return lines.map((line, idx) => {
            if (/^\d+\.\s/.test(line)) {
                return line;
            }
            return `${idx + 1}. ${line}`;
        }).join('\n');
    }
    return text;
}


/**
 * Extract all balanced JSON-like strings starting with '{' and ending with '}'
 */
function extractJSONObjects(text) {
    const objects = [];
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '{') {
            let braceCount = 1;
            let j = i + 1;
            while (j < text.length && braceCount > 0) {
                if (text[j] === '{') braceCount++;
                else if (text[j] === '}') braceCount--;
                j++;
            }
            if (braceCount === 0) {
                objects.push(text.substring(i, j));
            }
        }
    }
    return objects;
}

/**
 * Main state machine execution function
 */
async function executeAgenticFlow(sessionId, userMessage, simulatorContext = null) {
    const session = await prisma.chatSession.findUnique({
        where: { id: sessionId },
        include: { agent: true }
    });

    if (!session || session.agent.framework !== 'agenticflow') {
        throw new Error('Invalid session or not an AgenticFlow agent');
    }

    let rawVariables = (typeof session.variablesSnapshot === 'string' 
        ? JSON.parse(session.variablesSnapshot) 
        : session.variablesSnapshot) || {};
    let updatedVariables = { ...rawVariables };

    // Load active agent flow (specific variant or default first variant)
    let activeFlowId = updatedVariables.sys_active_flow_id;
    let agentFlow;
    if (simulatorContext && simulatorContext.agentFlow) {
        agentFlow = simulatorContext.agentFlow;
    } else {
        if (activeFlowId) {
            agentFlow = await prisma.agentFlow.findUnique({
                where: { id: activeFlowId }
            });
        }
    }
    if (!agentFlow) {
        const agentFlows = await prisma.agentFlow.findMany({
            where: { agentId: session.agent.id }
        });
        if (agentFlows.length > 0) {
            // Predictably prefer the flow variant containing 'booking' or 'default' (case-insensitive)
            agentFlow = agentFlows.find(f => 
                f.variantName.toLowerCase().includes('booking') || 
                f.variantName.toLowerCase().includes('default')
            );
            // Fallback: sort alphabetically to ensure deterministic ordering
            if (!agentFlow) {
                agentFlows.sort((a, b) => a.variantName.localeCompare(b.variantName));
                agentFlow = agentFlows[0];
            }
            if (agentFlow) {
                updatedVariables.sys_active_flow_id = agentFlow.id;
            }
        }
    }

    if (!agentFlow) {
        return { role: 'bot', content: 'AgenticFlow graph not found. Please publish the agent.' };
    }

    const nodes = typeof agentFlow.nodes === 'string' ? JSON.parse(agentFlow.nodes) : (agentFlow.nodes || []);
    const edges = typeof agentFlow.edges === 'string' ? JSON.parse(agentFlow.edges) : (agentFlow.edges || []);

    const rawHistory = await prisma.chatMessage.findMany({
        where: { sessionId: session.id },
        orderBy: { sentAt: 'desc' },
        take: 8
    });
    const history = rawHistory.reverse();

    const startNodeData = nodes.find(n => n.type === 'startNode');
    const globalSettings = startNodeData?.data || {};

    let currentNodeId = session.currentNodeId;
    let currentNode = currentNodeId ? nodes.find(n => n.id === currentNodeId) : null;

    // Traverse from Start Node if this is a new session OR if the current node was deleted/not found
    if (!currentNodeId || !currentNode) {
        const startNode = nodes.find(n => n.type === 'startNode');
        if (!startNode) return { role: 'bot', content: 'Configuration error: No Start Node found.' };
        
        const startEdge = edges.find(e => e.source === startNode.id);
        if (startEdge) {
            currentNodeId = startEdge.target;
        } else {
            return { role: 'bot', content: 'Configuration error: Start node has no connection.' };
        }
        
        currentNode = nodes.find(n => n.id === currentNodeId);
        if (!currentNode) return { role: 'bot', content: 'Configuration error: Current node not found.' };
    }

    const responses = [];
    let isWaitingForResponse = false;
    let nextNodeId = currentNodeId; // Use the resolved currentNodeId (not session.currentNodeId directly)

    let loopCount = 0;
    
    // We start by evaluating the edges of the node we are CURRENTLY sitting on, 
    // because the user's message is a response to this node.
    // However, if this is a brand new session, there is no previous node, 
    // so we shouldn't evaluate edges first. We just want the first node to execute.
    let evaluateEdgesFirst = !!session.currentNodeId;
    let transitionError = false;

    while (loopCount < 10) {
        loopCount++;
        
        currentNode = nodes.find(n => n.id === nextNodeId);
        if (!currentNode) {
            const msg = await saveAndEmitMessage(sessionId, "[Error: Node not found]", nextNodeId);
            responses.push(msg);
            break;
        }

        const outgoingEdges = edges.filter(e => e.source === nextNodeId);
        const config = currentNode.data || {};
        let currentResponse = "";
        let nextTargetId = nextNodeId;
        const hasDirectTransferNext = outgoingEdges.length === 1 && (() => {
          const nextNode = nodes.find(n => n.id === outgoingEdges[0].target);
          return nextNode && nextNode.type === 'apiNode' && (nextNode.data?.actionType === 'Transfer' || nextNode.data?.actionType === 'Agent');
        })();
        const isNonInteractive = ['apiNode', 'snippetNode', 'milestoneNode', 'logicNode', 'redirectNode'].includes(currentNode.type) || 
                                 (currentNode.type === 'promptNode' && (config.skipInput === true || (config.isStatic === true && config.skipInput !== false) || hasDirectTransferNext));

        // ==========================================
        // STEP A: EVALUATE EDGES (Only if evaluating first, or if non-interactive)
        // ==========================================
        if (evaluateEdgesFirst) {
            evaluateEdgesFirst = false; // Only do this once per turn

            if (outgoingEdges.length > 0) {
                if (isNonInteractive) {
                    nextTargetId = outgoingEdges[0].target;
                } else {
                    // Check Validation First for Prompt Nodes
                    let bypassLLM = false;
                    if (currentNode.type === 'promptNode' && config.validationType && config.validationType !== 'none') {
                        let isValid = true;
                        const uMsg = (userMessage || '').trim();
                        if (config.validationType === 'text') {
                            if (uMsg.length === 0) isValid = false;
                        } else if (config.validationType === 'number') {
                            if (isNaN(Number(uMsg)) || uMsg.length === 0) isValid = false;
                        } else if (config.validationType === 'phone') {
                            const cleanPhone = uMsg.replace(/\D/g, '');
                            if (cleanPhone.length !== 10) isValid = false;
                        } else if (config.validationType === 'email') {
                            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                            if (!emailRegex.test(uMsg)) isValid = false;
                        }

                        if (!isValid) {
                            const msg = await saveAndEmitMessage(sessionId, config.validationErrorMessage || "Invalid input. Please try again.", currentNode.id);
                            responses.push(msg);
                            nextNodeId = currentNode.id;
                            break; // Stop immediately, returning the validation error
                        }
                        
                        // Validation passed! If we're just collecting a generic response and there's 1 outgoing edge, bypass LLM
                        if (outgoingEdges.length === 1) {
                            bypassLLM = true;
                            nextTargetId = outgoingEdges[0].target;
                        }
                    }

                    if (!bypassLLM) {
                        // Partition edges into intent edges and deterministic fallback edges
                        const intentEdges = [];
                        let fallbackEdge = null;

                        for (const e of outgoingEdges) {
                        const edgeConfig = config.edgesList?.find(item => item.id === e.sourceHandle || item.id === e.id) || {};
                        const cond = (edgeConfig.condition || '').toLowerCase().trim();
                        if (cond === 'else' || cond === 'always' || cond === 'always proceed') {
                            fallbackEdge = e;
                        } else {
                            intentEdges.push({ edge: e, config: edgeConfig });
                        }
                    }

                    if (intentEdges.length === 0) {
                        if (fallbackEdge) {
                            nextTargetId = fallbackEdge.target;
                        } else {
                            nextTargetId = currentNode.id;
                        }
                    } else if (intentEdges.length === 1 && !fallbackEdge) {
                        nextTargetId = intentEdges[0].edge.target;
                    } else {
                        // We have intent edges (either >1 or 1 with a fallback). Call LLM router.
                        const edgeDescriptions = intentEdges.map(({ edge, config: edgeConfig }, idx) => {
                            const targetNode = nodes.find(n => n.id === edge.target);
                            const conditionText = edgeConfig.condition || `User means ${targetNode?.data?.label || 'Edge '+idx}`;
                            return `- Target ID: "${edge.target}" | Condition: ${conditionText}`;
                        }).join('\n');

                        const strictGuardrails = config.strictGuardrails !== false;
                        const customRulesSection = config.customGuardrails ? `\nCustom Instructions for this node:\n${config.customGuardrails}` : '';
                        
                        const outOfContextRules = strictGuardrails ? `
Strict Out-Of-Context Rules:
1. If user message is off-topic (unrelated to: "${globalSettings.globalSystemPrompt || 'conversational dialogue'}"), set target=null, is_off_topic=true, refusal_message=polite refusal.
2. Short/common greetings, thank yous, confirmations, numbers/dates/names are ALWAYS ON-topic (is_off_topic=false).
3. Respect custom rules: ${customRulesSection}` : `Set target=null, is_off_topic=false, refusal_message=null.`;

                        const recentHistory = history.slice(-4);
                        const historyContext = recentHistory.length > 0
                            ? recentHistory.map(m => `${m.role === 'bot' ? 'Assistant' : 'User'}: ${m.content}`).join('\n')
                            : 'No previous messages.';

                        const transitionPrompt = `You are a conversational router state machine.
Determine which transition is met based on the user's message and recent history.

Recent History:
${historyContext}

Latest User Message: "${userMessage}"

Transitions:
${edgeDescriptions}

Rules:
- Match transition -> set "target" to Target ID.
- No match -> set "target" to null.
- Guardrails: ${outOfContextRules}

Output JSON format:
{
  "target": "target_node_id_or_null",
  "is_off_topic": true,
  "refusal_message": "message_or_null"
}`;

                        try {
                            const transitionResult = await callGroq([{ role: 'system', content: transitionPrompt }], {
                                temperature: 0,
                                jsonMode: true,
                                maxTokens: 150,
                                agentId: session.agent.id
                            });
                            let parsed = {};
                            try {
                                parsed = JSON.parse(transitionResult.trim().replace(/^```json\s*/, '').replace(/\s*```$/, ''));
                            } catch (err) {
                                const candidates = extractJSONObjects(transitionResult);
                                let success = false;
                                for (let i = candidates.length - 1; i >= 0; i--) {
                                    try {
                                        const parsedObj = JSON.parse(candidates[i]);
                                        if (parsedObj && (parsedObj.hasOwnProperty('target') || parsedObj.hasOwnProperty('is_off_topic'))) {
                                            parsed = parsedObj;
                                            success = true;
                                            break;
                                        }
                                    } catch (e) {}
                                }
                                if (!success) {
                                    try {
                                        const jsonMatch = transitionResult.match(/\{[\s\S]*\}/);
                                        parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
                                    } catch (jsonErr) {
                                        parsed = {};
                                    }
                                }
                            }

                            if (parsed.is_off_topic) {
                                const msg = await saveAndEmitMessage(sessionId, parsed.refusal_message || "I'm sorry, I can only help you with the current topic.", currentNode.id);
                                responses.push(msg);
                                nextNodeId = currentNode.id;
                                break; // Stop immediately, returning the refusal and staying on current node
                            }

                            if (parsed.target) {
                                nextTargetId = parsed.target;
                            } else {
                                if (fallbackEdge) {
                                    nextTargetId = fallbackEdge.target;
                                } else {
                                    nextTargetId = currentNode.id;
                                }
                            }
                        } catch (e) {
                            console.error("Transition LLM execution error (falling back):", e);
                            if (fallbackEdge) {
                                nextTargetId = fallbackEdge.target;
                            } else {
                                nextTargetId = currentNode.id;
                            }
                        }
                    }
                    } // end if (!bypassLLM)
                }
            }

            // If a transition occurred based on user input, jump to the new node immediately!
            // We DO NOT execute the old node's logic.
            if (nextTargetId !== currentNode.id) {
                nextNodeId = nextTargetId;
                
                // If it was a prompt node with saveUserResponse, save it BEFORE jumping
                if (currentNode.type === 'promptNode' && config.saveUserResponse) {
                    if (config.extractionType === 'multi_variable' && config.variableMappings && config.variableMappings.length > 0) {
                        try {
                            const mappingPrompt = `Extract the following information from the user message into JSON format.
User Message: "${userMessage}"
Required fields:
${config.variableMappings.map(m => `- ${m.variable}: ${m.description}`).join('\n')}

Respond ONLY with a valid JSON object containing these keys. Do not include markdown code blocks.`;
                            const extractedRes = await callGroq([{ role: 'user', content: mappingPrompt }], {
                                model: 'gemini-3.5-flash',
                                temperature: 0.1,
                                maxTokens: 200,
                                agentId: session.agent.id
                            });
                            
                            let extractedJson = {};
                            try {
                                extractedJson = JSON.parse(extractedRes.replace(/```json/g, '').replace(/```/g, '').trim());
                            } catch (parseErr) {
                                const candidates = extractJSONObjects(extractedRes);
                                if (candidates.length > 0) {
                                    try { extractedJson = JSON.parse(candidates[candidates.length - 1]); } catch(e){}
                                } else {
                                    const jsonMatch = extractedRes.match(/\{[\s\S]*\}/);
                                    if (jsonMatch) {
                                        try { extractedJson = JSON.parse(jsonMatch[0]); } catch(e){}
                                    }
                                }
                            }
                            
                            for (const m of config.variableMappings) {
                                if (extractedJson[m.variable] !== undefined) {
                                    updatedVariables[m.variable] = extractedJson[m.variable];
                                }
                            }
                        } catch (err) {
                            console.error("Multi-variable extraction failed:", err);
                        }
                    } else if (config.extractionType === 'extract_number' && config.assignedVariable) {
                        const wordToNum = { 
                            "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, 
                            "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
                            "eleven": 11, "twelve": 12, "twenty": 20
                        };
                        const match = userMessage.match(/\d+/);
                        if (match) {
                            updatedVariables[config.assignedVariable] = match[0];
                        } else {
                            const words = userMessage.toLowerCase().split(/\s+/);
                            let found = false;
                            for (let word of words) {
                                if (wordToNum[word]) {
                                    updatedVariables[config.assignedVariable] = wordToNum[word].toString();
                                    found = true;
                                    break;
                                }
                            }
                            if (!found) {
                                updatedVariables[config.assignedVariable] = userMessage;
                            }
                        }
                    } else if (config.assignedVariable) {
                        updatedVariables[config.assignedVariable] = userMessage;
                    }
                }
                continue; 
            } else {
                // Stay on current node: DO NOT re-execute prompt node's LLM call.
                const msg = await saveAndEmitMessage(sessionId, config.fallbackMessage || "Could you please clarify?", currentNode.id);
                responses.push(msg);
                break;
            }
        }

        // ==========================================
        // STEP B: EXECUTE NODE LOGIC
        // ==========================================
        // We only get here if:
        // 1. We transitioned to a new node in this turn.
        // 2. Or we failed to transition (target = null) and must re-execute the current node to handle fallback.
        
        if (currentNode.type === 'promptNode') {
            if (config.isStatic) {
                currentResponse = applyStaticFormatting(interpolateVariables(config.promptText, updatedVariables), config.formattingStyle);
            } else {
                let basePrompt = config.promptText || 'You are a helpful assistant.';
                 const guardrails = `[STRICT GUARDRAILS]
1. Do not answer off-topic questions. Focus strictly on the task instructions.
2. Only use the provided facts. Do not guess or hallucinate details.
3. Keep response concise and focused on the immediate step.`;

                let systemPrompt = config.strictGuardrails !== false
                    ? `${guardrails}\n\n[CURRENT TASK INSTRUCTIONS]\n${basePrompt}`
                    : basePrompt;
                
                if (config.formattingStyle) {
                    if (config.formattingStyle === 'concise') {
                        systemPrompt += `\n\n[FORMATTING STRICT RULE] You MUST keep your response extremely concise and direct. Do NOT use unnecessary conversational filler. Keep it brief.`;
                    } else if (config.formattingStyle === 'bulleted') {
                        systemPrompt += `\n\n[FORMATTING STRICT RULE] You MUST structure your response strictly using bullet points. Do NOT output regular paragraphs without bullet points.`;
                    } else if (config.formattingStyle === 'step_by_step') {
                        systemPrompt += `\n\n[FORMATTING STRICT RULE] You MUST provide a step-by-step response. Start each step on a new line and number them.`;
                    }
                }
                if (globalSettings.globalSystemPrompt) {
                    systemPrompt = `[GLOBAL SYSTEM CONTEXT]\n${globalSettings.globalSystemPrompt}\n\n${systemPrompt}`;
                }

                // Knowledge Base Context Injection (optimized: only if KB has documents)
                if (config.enableKnowledgeBase === true) {
                    try {
                        const kbCount = await prisma.agentKnowledge.count({
                            where: { agentId: session.agent.id }
                        });
                        if (kbCount > 0) {
                            // Try to use the most recent user message from history for the semantic search
                        const latestUserMsg = [...history].reverse().find(m => m.role === 'user')?.content || userMessage || '';
                        if (latestUserMsg) {
                            // OPTION 1: Router LLM Call
                            const routerPrompt = `Does the following user message require looking up factual information or internal documentation? Answer ONLY "YES" or "NO". Message: "${latestUserMsg}"`;
                            const routerResponse = await callGroq([{ role: 'user', content: routerPrompt }], { 
                                model: 'gemini-3.5-flash', 
                                maxTokens: 5, 
                                temperature: 0,
                                agentId: session.agent.id
                            });

                            const isRouterYes = routerResponse.trim().toUpperCase().includes('YES');
                            const matches = await qdrantService.searchKnowledge(session.agent.id, latestUserMsg, 3);
                            
                            // Hybrid logic: score >= 0.48 if router says YES, score >= 0.60 if router says NO
                            const threshold = isRouterYes ? 0.48 : 0.60;
                            const validMatches = (matches || []).filter(m => m.score >= threshold);

                            if (validMatches && validMatches.length > 0) {
                                const contextStr = validMatches.map(m => `Title: ${m.title}\nContent: ${m.content}`).join('\n\n');
                                systemPrompt += `\n\n[KNOWLEDGE BASE CONTEXT]\nUse the following verified knowledge base snippets to answer the user's query if relevant. If it is not relevant to their question, ignore it.\n\n${contextStr}`;
                            }
                        }
                        }
                    } catch (err) {
                        console.error('[Qdrant AgenticFlow Injection Error]', err);
                    }
                }

                const messages = [
                    { role: 'system', content: interpolateVariables(systemPrompt, updatedVariables) }
                ];

                history.forEach(m => {
                    if(m.role === 'user' || m.role === 'bot') {
                        messages.push({ role: m.role === 'bot' ? 'assistant' : 'user', content: m.content });
                    }
                });



                // If we are executing this prompt node AFTER a transition, the user's message is technically 
                // what caused the transition. But Groq ALREADY has it in the database `history` array!
                // So the LLM will see the user's input and naturally generate the correct next prompt.

                const modelToUse = updatedVariables.sys_preferred_model || (config.model && config.model !== 'FloatGPT small 24b' ? config.model : (globalSettings.model || 'gemini-3.5-flash'));
                const tempToUse = config.temperature !== undefined ? config.temperature : (globalSettings.temperature ?? 0.15);
                const maxTokensToUse = config.maxTokens !== undefined ? config.maxTokens : (globalSettings.maxTokens ?? 200);
                const topPToUse = config.topP !== undefined ? config.topP : (globalSettings.topP ?? 0.9);
                const freqPenaltyToUse = config.freqPenalty !== undefined ? config.freqPenalty : (globalSettings.freqPenalty ?? 1.0);
                const presPenaltyToUse = config.presPenalty !== undefined ? config.presPenalty : (globalSettings.presPenalty ?? 1.0);
                const stopSequencesToUse = config.stopSequences !== undefined ? config.stopSequences : (globalSettings.stopSequences || '');

                try {
                    currentResponse = await callGroq(messages, {
                        model: modelToUse,
                        temperature: tempToUse,
                        maxTokens: maxTokensToUse,
                        topP: topPToUse,
                        freqPenalty: freqPenaltyToUse,
                        presPenalty: presPenaltyToUse,
                        stopSequences: stopSequencesToUse,
                        agentId: session.agent.id
                    });
                } catch (llmErr) {
                    console.error("Groq LLM execution failed:", llmErr.message);
                    currentResponse = "⚠️ [Service Temporarily Unavailable] I'm sorry, I am currently experiencing high demand or rate limits from the AI provider. Please try again in a few moments.";
                }
            }

            if (config.responseType && config.responseType !== 'text') {
                if (config.responseType === 'quick_reply') {
                    let replies = config.quickReplies || [];
                    if (replies.length === 1 && replies[0].label && replies[0].label.startsWith('{{') && replies[0].label.endsWith('}}')) {
                        const varName = replies[0].label.slice(2, -2).trim();
                        let resolved = updatedVariables[varName];
                        if (resolved) {
                            if (typeof resolved === 'string') {
                                try { resolved = JSON.parse(resolved); } catch (e) {}
                            }
                            if (Array.isArray(resolved)) {
                                replies = resolved.map(item => {
                                    if (typeof item === 'object' && item !== null) {
                                        return { label: item.label || item.name || item.text || String(item) };
                                    }
                                    return { label: String(item) };
                                });
                            }
                        }
                    } else {
                        replies = replies.map(qr => ({
                            label: interpolateVariables(qr.label, updatedVariables)
                        }));
                    }
                    currentResponse = JSON.stringify({
                        type: 'quick_reply',
                        text: currentResponse,
                        replies: replies
                    });
                } else if (config.responseType === 'date' || config.responseType === 'time') {
                    currentResponse = JSON.stringify({
                        type: 'user_input',
                        text: currentResponse,
                        validation: config.responseType,
                        lockPast: config.dateLockPast !== false,
                        min: config.timeMin || '09:00',
                        max: config.timeMax || '23:59'
                    });
                }
            }
        } else if (currentNode.type === 'apiNode') {
            let logEntry = {
                id: `api-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                nodeName: config.label || 'API Action',
                actionType: config.actionType,
                timestamp: new Date().toLocaleString(),
                method: config.webhookMethod || 'POST',
                url: config.webhookUrl || '',
                statusCode: 200,
                latency: '0ms',
                payload: '',
                response: ''
            };

            if (config.actionType === 'Hangup') {
                currentResponse = interpolateVariables(config.endMessage || "The conversation has ended. Goodbye!", updatedVariables);
                logEntry.url = 'Action: Hangup';
                logEntry.method = 'SYSTEM';
                logEntry.response = JSON.stringify({ endMessage: currentResponse });
                
                let existingLogs = [];
                try { existingLogs = JSON.parse(updatedVariables._api_logs || '[]'); } catch(e){}
                existingLogs.push(logEntry);
                updatedVariables._api_logs = JSON.stringify(existingLogs);
                
                if (currentResponse) {
                    const msg = await saveAndEmitMessage(sessionId, currentResponse, currentNode.id);
                    responses.push(msg);
                }
                nextNodeId = null;
                break;
            } else if (config.actionType === 'Transfer' || config.actionType === 'Agent') {
                await prisma.chatSession.update({
                    where: { id: sessionId },
                    data: {
                        status: 'awaiting_agent',
                        currentPoolId: config.targetPoolId || null
                    }
                });
                const randomSecs = Math.floor(Math.random() * (180 - 60 + 1)) + 60;
                const displayMin = Math.floor(randomSecs / 60);
                const displaySec = randomSecs % 60;
                const formattedTime = `${displayMin}:${displaySec < 10 ? '0' : ''}${displaySec}`;
                currentResponse = `🔀 Connecting you to a live support representative... (Estimated wait time: ~${formattedTime} mins)`;
                
                logEntry.url = `Action: Transfer to Pool ${config.targetPoolId || ''}`;
                logEntry.method = 'SYSTEM';
                logEntry.response = JSON.stringify({ 
                    status: 'awaiting_agent', 
                    pool: config.targetPoolId,
                    reason: config.transferReason || null
                });
                
                let existingLogs = [];
                try { existingLogs = JSON.parse(updatedVariables._api_logs || '[]'); } catch(e){}
                existingLogs.push(logEntry);
                updatedVariables._api_logs = JSON.stringify(existingLogs);

                if (currentResponse) {
                    const msg = await saveAndEmitMessage(sessionId, currentResponse, currentNode.id, 'system');
                    responses.push(msg);
                }

                // 📡 Push real-time alert to ALL connected LiveChat staff so the queue updates instantly
                // instead of waiting for the 4-second polling cycle.
                if (global.io) {
                    const sessionForChannel = await prisma.chatSession.findUnique({ where: { id: sessionId }, select: { channel: true } });
                    const resolvedChannel = sessionForChannel?.channel || 'chat';
                    global.io.emit('new_session_awaiting', {
                        sessionId,
                        poolId: config.targetPoolId || null,
                        channel: resolvedChannel
                    });
                    console.log(`📡 [WS Emit] Broadcasted new_session_awaiting to all staff for session: ${sessionId}`);

                    const { pushNotifyAgents } = require('./fcmService');
                    if (config.targetPoolId) {
                        pushNotifyAgents(config.targetPoolId, sessionId, resolvedChannel).catch(() => {});
                    }
                }

                nextNodeId = null;
                break;
            } else if (config.actionType === 'Webhook' || config.actionType === 'API Trigger' || config.actionType === 'Webhook / API Trigger' || config.actionType === 'Email') {
                // Execute Webhook/Email in the background to prevent thread blocking and allow real-time client interaction
                runWebhookAndResumeInBackground(sessionId, currentNode, updatedVariables, nodes, edges, globalSettings);
                currentResponse = null;
                nextNodeId = currentNode.id;
                isWaitingForResponse = true;
                break;
            } else {
                currentResponse = `[Action Executed: ${config.actionType || 'Unknown'}]`;
            }

            // Append log entry to system variables snapshot
            let existingLogs = [];
            try {
                existingLogs = JSON.parse(updatedVariables._api_logs || '[]');
            } catch (e) {}
            existingLogs.push(logEntry);
            updatedVariables._api_logs = JSON.stringify(existingLogs);
        } else if (currentNode.type === 'snippetNode') {
            currentResponse = `[Snippet Executed: ${config.snippetName || 'Unknown Snippet'}]`;
        } else if (currentNode.type === 'redirectNode') {
            if (config.redirectType === 'flow' && config.targetFlowId) {
                const targetFlow = await prisma.agentFlow.findUnique({
                    where: { id: config.targetFlowId }
                });
                if (targetFlow) {
                    const targetNodes = typeof targetFlow.nodes === 'string' ? JSON.parse(targetFlow.nodes) : (targetFlow.nodes || []);
                    const targetEdges = typeof targetFlow.edges === 'string' ? JSON.parse(targetFlow.edges) : (targetFlow.edges || []);
                    const startNode = targetNodes.find(n => n.type === 'startNode');
                    const startEdge = startNode ? targetEdges.find(e => e.source === startNode.id) : null;
                    
                    if (startEdge) {
                        nextNodeId = startEdge.target;
                        updatedVariables.sys_active_flow_id = targetFlow.id;
                        // Reload nodes and edges to context of the redirected flow variant
                        nodes.length = 0;
                        nodes.push(...targetNodes);
                        edges.length = 0;
                        edges.push(...targetEdges);
                        
                        currentResponse = null;
                        continue;
                    } else {
                        currentResponse = "[Redirect Error: Target flow has no start connection]";
                    }
                } else {
                    currentResponse = "[Redirect Error: Target flow not found]";
                }
            } else if (config.redirectType === 'agent' && config.targetFlowId) {
                await prisma.chatSession.update({
                    where: { id: sessionId },
                    data: {
                        status: 'awaiting_agent',
                        currentPoolId: config.targetFlowId || null
                    }
                });
                currentResponse = "Connecting you to a live representative. Please wait...";
            } else {
                currentResponse = `[Redirected to: ${config.promptText || 'Status Portal'}]`;
            }
        } else if (currentNode.type === 'milestoneNode') {
            const goalName = (config.goalName || 'achieved').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
            updatedVariables[`milestone_${goalName}`] = true;
            if (config.milestoneVariable) {
                let val = parseInt(updatedVariables[config.milestoneVariable] || '0', 10);
                updatedVariables[config.milestoneVariable] = (val + 1).toString();
            }
            currentResponse = null; 
        }

        if (currentResponse) {
            const showToUser = currentNode.type === 'promptNode' ? (config.showUser !== false) : true;
            if (showToUser) {
                const msg = await saveAndEmitMessage(sessionId, currentResponse, currentNode.id);
                responses.push(msg);
            }
        }

        // ==========================================
        // STEP C: POST-EXECUTION TRANSITION (For non-interactive or auto-advancing nodes)
        // ==========================================
        if (outgoingEdges.length > 0) {
            if (isNonInteractive) {
                if (currentNode.type === 'logicNode' || currentNode.type === 'apiNode') {
                    let logicTargetId = null;

                    if (config.useAI) {
                        // AI-based condition evaluation
                        const edgeDescriptions = outgoingEdges.map((e, idx) => {
                            const edgeConfig = config.edgesList?.find(item => item.id === e.sourceHandle || item.id === e.id) || {};
                            const targetNode = nodes.find(n => n.id === e.target);
                            const conditionText = edgeConfig.condition || `User intent matches ${targetNode?.data?.label || 'Edge '+idx}`;
                            return `- Target ID: "${e.target}" | Condition: ${conditionText}`;
                        }).join('\n');

                        const recentHistory = history.slice(-4);
                        const historyContext = recentHistory.length > 0
                            ? recentHistory.map(m => `${m.role === 'bot' ? 'Assistant' : 'User'}: ${m.content}`).join('\n')
                            : 'No previous messages.';

                        const transitionPrompt = `You are a state machine condition evaluator.
Determine which transition is met based on the user's latest message, recent history, and variables.

Recent History:
${historyContext}
Latest User Message: "${userMessage}"
Context/Variables: ${JSON.stringify(updatedVariables)}

Transitions available:
${edgeDescriptions}

Output JSON format:
{
  "target": "target_node_id_or_null"
}`;

                        try {
                            const transitionResult = await callGroq([{ role: 'system', content: transitionPrompt }], {
                                temperature: 0,
                                jsonMode: true,
                                maxTokens: 150,
                                agentId: session.agent.id
                            });
                            let parsed;
                            try {
                                parsed = JSON.parse(transitionResult.trim().replace(/^```json\s*/, '').replace(/\s*```$/, ''));
                            } catch (err) {
                                const jsonMatch = transitionResult.match(/\{[\s\S]*\}/);
                                parsed = JSON.parse(jsonMatch ? jsonMatch[0] : transitionResult);
                            }
                            if (parsed.target) {
                                logicTargetId = parsed.target;
                            }
                        } catch (e) {
                            console.error("Condition LLM parse error:", e);
                        }
                    } else {
                        // Deterministic variable-based condition evaluation
                        let elseTargetId = null;
                        
                        if (config.edgesList && config.edgesList.length > 0) {
                            for (const edgeRule of config.edgesList) {
                                const canvasEdge = outgoingEdges.find(e => e.sourceHandle === edgeRule.id || e.id === edgeRule.id);
                                if (!canvasEdge) continue;

                                if (edgeRule.operator === 'else') {
                                    elseTargetId = canvasEdge.target;
                                    continue;
                                }

                                 let varValue = updatedVariables[edgeRule.variable];
                                 
                                 // Robust resolution supporting propertyPath or variable containing dots
                                 let resolvePath = null;
                                 let baseVar = edgeRule.variable;
                                 
                                 if (edgeRule.propertyPath && edgeRule.propertyPath.trim()) {
                                     resolvePath = edgeRule.propertyPath.trim();
                                 } else if (edgeRule.variable && edgeRule.variable.includes('.')) {
                                     const parts = edgeRule.variable.split('.');
                                     baseVar = parts[0];
                                     resolvePath = parts.slice(1).join('.');
                                 }
                                 
                                 if (resolvePath) {
                                     let current = updatedVariables[baseVar];
                                     const pathParts = resolvePath.split('.');
                                     for (const part of pathParts) {
                                         if (current === null || current === undefined) {
                                             current = undefined;
                                             break;
                                         }
                                         if (typeof current === 'string') {
                                             try {
                                                 current = JSON.parse(current);
                                             } catch (e) {
                                                 current = undefined;
                                                 break;
                                             }
                                         }
                                         current = current[part];
                                     }
                                     varValue = current;
                                 }

                                 const compValue = edgeRule.value;
                                 let conditionMet = false;

                                switch (edgeRule.operator) {
                                    case '==':
                                        conditionMet = (String(varValue) === String(compValue));
                                        break;
                                    case '!=':
                                        conditionMet = (String(varValue) !== String(compValue));
                                        break;
                                    case 'contains':
                                        conditionMet = String(varValue).toLowerCase().includes(String(compValue).toLowerCase());
                                        break;
                                    case '>':
                                        conditionMet = Number(varValue) > Number(compValue);
                                        break;
                                    case '<':
                                        conditionMet = Number(varValue) < Number(compValue);
                                        break;
                                    default:
                                        conditionMet = (String(varValue) === String(compValue));
                                }

                                if (conditionMet) {
                                    logicTargetId = canvasEdge.target;
                                    break;
                                }
                            }
                        }

                        if (!logicTargetId && elseTargetId) {
                            logicTargetId = elseTargetId;
                        }
                    }

                    nextNodeId = logicTargetId || outgoingEdges[0].target;
                } else {
                    // Instantly jump to next node for other non-interactive nodes
                    nextNodeId = outgoingEdges[0].target;
                }
                continue;
            } else {
                // It's an interactive Prompt Node. We wait for user input.
                break;
            }
        } else {
            // No outgoing edges (e.g. Hangup). Stop loop.
            break;
        }
    }

    // Determine if the flow has reached its completion / end state (Hangup or no active node)
    let hasEnded = false;
    const currentSession = await prisma.chatSession.findUnique({
        where: { id: sessionId }
    });

    if (currentSession && (currentSession.status === 'awaiting_agent' || currentSession.status === 'agent_connected')) {
        hasEnded = false;
    } else {
        const finalNode = nextNodeId ? nodes.find(n => n.id === nextNodeId) : null;
        if (!nextNodeId || !finalNode) {
            hasEnded = true;
        } else if (finalNode.type === 'apiNode' && finalNode.data?.actionType === 'Hangup') {
            hasEnded = true;
        } else {
            hasEnded = false;
        }
    }

    // 4. Update Session State
    // Re-read the session to preserve awaiting_agent/agent_connected status set by Transfer nodes
    const finalSession = await prisma.chatSession.findUnique({ where: { id: sessionId } });
    const preserveAgentStatus = finalSession && ['awaiting_agent', 'agent_connected'].includes(finalSession.status);
    const finalStatus = hasEnded ? 'completed' : (preserveAgentStatus ? finalSession.status : (isWaitingForResponse ? 'waiting_for_response' : 'active_bot'));
    await prisma.chatSession.update({
        where: { id: sessionId },
        data: {
            currentNodeId: nextNodeId,
            variablesSnapshot: updatedVariables,
            status: finalStatus,
            endedAt: hasEnded ? new Date() : null
        }
    });

    await syncDiscoveredVariables(session.agent.id, updatedVariables);

    if (hasEnded && global.io) {
        global.io.to(sessionId).emit('session_terminated', { sessionId });
    }

    if (responses.length === 0 && !isWaitingForResponse) {
        const msg = await saveAndEmitMessage(
            sessionId,
            hasEnded ? "The conversation flow has completed." : "I'm sorry, I didn't quite catch that. Could you please rephrase?",
            nextNodeId
        );
        responses.push(msg);
    }

    return responses;
}

async function runWebhookAndResumeInBackground(sessionId, webhookNode, variables, nodes, edges, globalSettings) {
    try {
        const config = webhookNode.data || {};
        let updatedVariables = { ...variables };

        // 1. Execute Webhook or Email
        let logEntry = {
            id: `api-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            nodeName: config.label || 'API Action',
            actionType: config.actionType,
            timestamp: new Date().toLocaleString(),
            method: config.actionType === 'Email' ? 'SMTP' : (config.webhookMethod || 'POST'),
            url: config.actionType === 'Email' ? `Email to: ${config.emailRecipient}` : (config.webhookUrl || ''),
            statusCode: 200,
            latency: '0ms',
            payload: '',
            response: ''
        };

        try {
            if (config.actionType === 'Email') {
                const startTime = Date.now();
                const result = await executeEmail(config, updatedVariables);
                logEntry.latency = `${Date.now() - startTime}ms`;
                logEntry.response = result.response;
                if (config.saveResponseVariable) {
                    updatedVariables[config.saveResponseVariable] = result.response;
                }
            } else {
                const webhookConfig = {
                    url: config.webhookUrl,
                    method: config.webhookMethod,
                    queryParams: config.webhookQuery,
                    headers: config.webhookHeaders,
                    authType: config.webhookAuthType,
                    authBasicUsername: config.webhookAuthBasicUsername,
                    authBasicPassword: config.webhookAuthBasicPassword,
                    authBearerToken: config.webhookAuthBearerToken,
                    bodyType: config.webhookBodyType,
                    bodyJson: config.webhookBodyJson
                };
                const result = await executeWebhook(webhookConfig, updatedVariables);
                logEntry.url = result.finalUrl;
                logEntry.payload = result.finalPayload;
                logEntry.latency = result.latency;
                logEntry.statusCode = result.status;
                logEntry.response = result.response;

                if (config.saveResponseVariable) {
                    updatedVariables[config.saveResponseVariable] = result.response;
                }
            }
        } catch (err) {
            console.error("Background Webhook/Email failed:", err.message);
            logEntry.statusCode = 500;
            logEntry.response = JSON.stringify({ error: err.message });
            if (config.saveResponseVariable) {
                updatedVariables[config.saveResponseVariable] = `Error: ${err.message}`;
            }
        }

        // Save logs
        let existingLogs = [];
        try { existingLogs = JSON.parse(updatedVariables._api_logs || '[]'); } catch (e) {}
        existingLogs.push(logEntry);
        updatedVariables._api_logs = JSON.stringify(existingLogs);

        // 2. Find next node
        const outgoingEdges = edges.filter(e => e.source === webhookNode.id);
        let nextTargetId = null;
        if (outgoingEdges.length > 0) {
            if (webhookNode.type === 'logicNode' || webhookNode.type === 'apiNode') {
                let logicTargetId = null;
                let elseTargetId = null;
                
                if (config.edgesList && config.edgesList.length > 0) {
                    for (const edgeRule of config.edgesList) {
                        const canvasEdge = outgoingEdges.find(e => e.sourceHandle === edgeRule.id || e.id === edgeRule.id);
                        if (!canvasEdge) continue;

                        if (edgeRule.operator === 'else') {
                            elseTargetId = canvasEdge.target;
                            continue;
                        }

                        let varValue = updatedVariables[edgeRule.variable];
                        let resolvePath = null;
                        let baseVar = edgeRule.variable;
                        if (edgeRule.propertyPath && edgeRule.propertyPath.trim()) {
                            resolvePath = edgeRule.propertyPath.trim();
                        } else if (edgeRule.variable && edgeRule.variable.includes('.')) {
                            const parts = edgeRule.variable.split('.');
                            baseVar = parts[0];
                            resolvePath = parts.slice(1).join('.');
                        }
                        
                        if (resolvePath) {
                            let current = updatedVariables[baseVar];
                            const pathParts = resolvePath.split('.');
                            for (const part of pathParts) {
                                if (current === null || current === undefined) { current = undefined; break; }
                                if (typeof current === 'string') {
                                    try { current = JSON.parse(current); } catch (e) { current = undefined; break; }
                                }
                                current = current[part];
                            }
                            varValue = current;
                        }

                        const compValue = edgeRule.value;
                        let conditionMet = false;
                        switch (edgeRule.operator) {
                            case '==': conditionMet = (String(varValue) === String(compValue)); break;
                            case '!=': conditionMet = (String(varValue) !== String(compValue)); break;
                            case 'contains': conditionMet = String(varValue).toLowerCase().includes(String(compValue).toLowerCase()); break;
                            case '>': conditionMet = Number(varValue) > Number(compValue); break;
                            case '<': conditionMet = Number(varValue) < Number(compValue); break;
                            default: conditionMet = (String(varValue) === String(compValue));
                        }

                        if (conditionMet) {
                            logicTargetId = canvasEdge.target;
                            break;
                        }
                    }
                }

                if (!logicTargetId && elseTargetId) {
                    logicTargetId = elseTargetId;
                }
                nextTargetId = logicTargetId || outgoingEdges[0].target;
            } else {
                nextTargetId = outgoingEdges[0].target;
            }
        }

        // 3. Resume state execution loop in the background!
        if (nextTargetId) {
            await resumeFlowExecutionLoop(sessionId, nextTargetId, updatedVariables, nodes, edges, globalSettings);
        } else {
            const finalSession = await prisma.chatSession.findUnique({ where: { id: sessionId } });
            const finalStatus = (finalSession && ['awaiting_agent', 'agent_connected'].includes(finalSession.status)) ? finalSession.status : 'active_bot';
            await prisma.chatSession.update({
                where: { id: sessionId },
                data: {
                    currentNodeId: webhookNode.id,
                    variablesSnapshot: updatedVariables,
                    status: finalStatus
                }
            });
            await syncDiscoveredVariables(finalSession.agentId, updatedVariables);
        }
    } catch (err) {
        console.error("Error in background resume:", err);
    }
}

async function resumeFlowExecutionLoop(sessionId, startNodeId, variables, nodes, edges, globalSettings) {
    let nextNodeId = startNodeId;
    let loopCount = 0;
    let updatedVariables = { ...variables };
    let lastExecutedNode = null;

    while (loopCount < 10 && nextNodeId) {
        loopCount++;
        const currentNode = nodes.find(n => n.id === nextNodeId);
        if (!currentNode) break;
        lastExecutedNode = currentNode;

        const config = currentNode.data || {};
        let currentResponse = "";
        const outgoingEdges = edges.filter(e => e.source === currentNode.id);
        const hasDirectTransferNext = outgoingEdges.length === 1 && (() => {
          const nextNode = nodes.find(n => n.id === outgoingEdges[0].target);
          return nextNode && nextNode.type === 'apiNode' && (nextNode.data?.actionType === 'Transfer' || nextNode.data?.actionType === 'Agent');
        })();
        const isNonInteractive = ['apiNode', 'snippetNode', 'milestoneNode', 'logicNode', 'redirectNode'].includes(currentNode.type) || 
                                 (currentNode.type === 'promptNode' && (config.skipInput === true || (config.isStatic === true && config.skipInput !== false) || hasDirectTransferNext));

        if (currentNode.type === 'promptNode') {
            if (config.isStatic) {
                currentResponse = applyStaticFormatting(interpolateVariables(config.promptText, updatedVariables), config.formattingStyle);
            } else {
                const rawHistory = await prisma.chatMessage.findMany({
                    where: { sessionId },
                    orderBy: { sentAt: 'desc' },
                    take: 8
                });
                const history = rawHistory.reverse();
                
                const guardrails = `[STRICT GUARDRAILS]
1. Do not answer off-topic questions. Focus strictly on the task instructions.
2. Only use the provided facts. Do not guess or hallucinate details.
3. Keep response concise and focused on the immediate step.`;

                let systemPrompt = config.strictGuardrails !== false
                    ? `${guardrails}\n\n[CURRENT TASK INSTRUCTIONS]\n${config.promptText || ''}`
                    : (config.promptText || '');
                if (globalSettings.globalSystemPrompt) {
                    systemPrompt = `[GLOBAL SYSTEM CONTEXT]\n${globalSettings.globalSystemPrompt}\n\n${systemPrompt}`;
                }

                const messages = [
                    { role: 'system', content: interpolateVariables(systemPrompt, updatedVariables) }
                ];
                history.forEach(m => {
                    if (m.role === 'user' || m.role === 'bot') {
                        messages.push({ role: m.role === 'bot' ? 'assistant' : 'user', content: m.content });
                    }
                });

                const modelToUse = updatedVariables.sys_preferred_model || (config.model && config.model !== 'FloatGPT small 24b' ? config.model : (globalSettings.model || 'gemini-3.5-flash'));
                const tempToUse = config.temperature !== undefined ? config.temperature : (globalSettings.temperature ?? 0.15);
                const maxTokensToUse = config.maxTokens !== undefined ? config.maxTokens : (globalSettings.maxTokens ?? 200);

                try {
                    currentResponse = await callGroq(messages, {
                        model: modelToUse,
                        temperature: tempToUse,
                        maxTokens: maxTokensToUse,
                        agentId: globalSettings.agentId
                    });
                } catch (llmErr) {
                    console.error("Groq LLM execution failed in background resume:", llmErr.message);
                    currentResponse = "⚠️ [Service Temporarily Unavailable] I'm sorry, I am currently experiencing high demand or rate limits from the AI provider. Please try again in a few moments.";
                }
            }
        } else if (currentNode.type === 'apiNode') {
            if (config.actionType === 'Webhook' || config.actionType === 'API Trigger' || config.actionType === 'Webhook / API Trigger' || config.actionType === 'Email') {
                try {
                    if (config.actionType === 'Email') {
                        const result = await executeEmail(config, updatedVariables);
                        if (config.saveResponseVariable) {
                            updatedVariables[config.saveResponseVariable] = result.response;
                        }
                    } else {
                        const webhookConfig = {
                            url: config.webhookUrl,
                            method: config.webhookMethod,
                            queryParams: config.webhookQuery,
                            headers: config.webhookHeaders,
                            authType: config.webhookAuthType,
                            authBasicUsername: config.webhookAuthBasicUsername,
                            authBasicPassword: config.webhookAuthBasicPassword,
                            authBearerToken: config.webhookAuthBearerToken,
                            bodyType: config.webhookBodyType,
                            bodyJson: config.webhookBodyJson
                        };
                        const result = await executeWebhook(webhookConfig, updatedVariables);
                        if (config.saveResponseVariable) {
                            updatedVariables[config.saveResponseVariable] = result.response;
                        }
                    }
                } catch (e) {
                    console.error("Nested webhook/email failed:", e);
                }
                currentResponse = null;
            } else if (config.actionType === 'Hangup') {
                currentResponse = interpolateVariables(config.endMessage || "The conversation has ended. Goodbye!", updatedVariables);
                nextNodeId = null;
            } else if (config.actionType === 'Transfer' || config.actionType === 'Agent') {
                await prisma.chatSession.update({
                    where: { id: sessionId },
                    data: {
                        status: 'awaiting_agent',
                        currentPoolId: config.targetPoolId || null
                    }
                });
                const transferMsg = `🔀 Connecting you to a live support representative...`;
                await saveAndEmitMessage(sessionId, transferMsg, currentNode.id, 'system');

                // 📡 Push real-time alert to ALL connected LiveChat staff
                if (global.io) {
                    const sessionForChannel = await prisma.chatSession.findUnique({ where: { id: sessionId }, select: { channel: true } });
                    const resolvedChannel = sessionForChannel?.channel || 'chat';
                    global.io.emit('new_session_awaiting', {
                        sessionId,
                        poolId: config.targetPoolId || null,
                        channel: resolvedChannel
                    });
                    console.log(`📡 [WS Emit] Broadcasted new_session_awaiting (non-interactive path) for session: ${sessionId}`);

                    const { pushNotifyAgents } = require('./fcmService');
                    if (config.targetPoolId) {
                        pushNotifyAgents(config.targetPoolId, sessionId, resolvedChannel).catch(() => {});
                    }
                }

                currentResponse = null;
                nextNodeId = null;
            }
        } else if (currentNode.type === 'snippetNode') {
            currentResponse = `[Snippet Executed: ${config.snippetName || 'Unknown Snippet'}]`;
        } else if (currentNode.type === 'redirectNode') {
            if (config.redirectType === 'flow' && config.targetFlowId) {
                const targetFlow = await prisma.agentFlow.findUnique({
                    where: { id: config.targetFlowId }
                });
                if (targetFlow) {
                    const targetNodes = typeof targetFlow.nodes === 'string' ? JSON.parse(targetFlow.nodes) : (targetFlow.nodes || []);
                    const targetEdges = typeof targetFlow.edges === 'string' ? JSON.parse(targetFlow.edges) : (targetFlow.edges || []);
                    const startNode = targetNodes.find(n => n.type === 'startNode');
                    const startEdge = startNode ? targetEdges.find(e => e.source === startNode.id) : null;
                    
                    if (startEdge) {
                        nextNodeId = startEdge.target;
                        updatedVariables.sys_active_flow_id = targetFlow.id;
                        nodes.length = 0;
                        nodes.push(...targetNodes);
                        edges.length = 0;
                        edges.push(...targetEdges);
                        
                        currentResponse = null;
                        continue;
                    } else {
                        currentResponse = "[Redirect Error: Target flow has no start connection]";
                    }
                } else {
                    currentResponse = "[Redirect Error: Target flow not found]";
                }
            } else if (config.redirectType === 'agent' && config.targetFlowId) {
                await prisma.chatSession.update({
                    where: { id: sessionId },
                    data: {
                        status: 'awaiting_agent',
                        currentPoolId: config.targetFlowId || null
                    }
                });
                currentResponse = "Connecting you to a live representative. Please wait...";
            } else {
                currentResponse = `[Redirected to: ${config.promptText || 'Status Portal'}]`;
            }
        } else if (currentNode.type === 'milestoneNode') {
            const goalName = (config.goalName || 'achieved').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
            updatedVariables[`milestone_${goalName}`] = true;
            if (config.milestoneVariable) {
                let val = parseInt(updatedVariables[config.milestoneVariable] || '0', 10);
                updatedVariables[config.milestoneVariable] = (val + 1).toString();
            }
            currentResponse = null;
        }

        if (currentResponse) {
            const showToUser = currentNode.type === 'promptNode' ? (config.showUser !== false) : true;
            if (showToUser) {
                await saveAndEmitMessage(sessionId, currentResponse, currentNode.id);
            }
        }

        let nextTargetId = null;
        if (outgoingEdges.length > 0) {
            if (isNonInteractive) {
                if (currentNode.type === 'logicNode' || currentNode.type === 'apiNode') {
                    let logicTargetId = null;
                    if (config.useAI) {
                        const edgeDescriptions = outgoingEdges.map((e, idx) => {
                            const edgeConfig = config.edgesList?.find(item => item.id === e.sourceHandle || item.id === e.id) || {};
                            const targetNode = nodes.find(n => n.id === e.target);
                            const conditionText = edgeConfig.condition || `User intent matches ${targetNode?.data?.label || 'Edge '+idx}`;
                            return `- Target ID: "${e.target}" | Condition: ${conditionText}`;
                        }).join('\n');
                        const transitionPrompt = `You are a state machine condition evaluator.\nDetermine which transition is met based on variables.\nContext/Variables: ${JSON.stringify(updatedVariables)}\nTransitions available:\n${edgeDescriptions}\nOutput JSON format:\n{\n  "target": "target_node_id_or_null"\n}`;
                        try {
                            const transitionResult = await callGroq([{ role: 'system', content: transitionPrompt }], {
                                temperature: 0, jsonMode: true, maxTokens: 150, agentId: globalSettings.agentId
                            });
                            let parsed;
                            try { parsed = JSON.parse(transitionResult.trim().replace(/^```json\s*/, '').replace(/\s*```$/, '')); } catch (err) {
                                const jsonMatch = transitionResult.match(/\{[\s\S]*\}/);
                                parsed = JSON.parse(jsonMatch ? jsonMatch[0] : transitionResult);
                            }
                            if (parsed.target) logicTargetId = parsed.target;
                        } catch (e) { console.error("Condition LLM parse error:", e); }
                    } else {
                        let elseTargetId = null;
                        if (config.edgesList && config.edgesList.length > 0) {
                            for (const edgeRule of config.edgesList) {
                                const canvasEdge = outgoingEdges.find(e => e.sourceHandle === edgeRule.id || e.id === edgeRule.id);
                                if (!canvasEdge) continue;
                                if (edgeRule.operator === 'else') { elseTargetId = canvasEdge.target; continue; }
                                let varValue = updatedVariables[edgeRule.variable];
                                let resolvePath = null;
                                let baseVar = edgeRule.variable;
                                if (edgeRule.propertyPath && edgeRule.propertyPath.trim()) resolvePath = edgeRule.propertyPath.trim();
                                else if (edgeRule.variable && edgeRule.variable.includes('.')) {
                                    const parts = edgeRule.variable.split('.'); baseVar = parts[0]; resolvePath = parts.slice(1).join('.');
                                }
                                if (resolvePath) {
                                    let current = updatedVariables[baseVar];
                                    const pathParts = resolvePath.split('.');
                                    for (const part of pathParts) {
                                        if (current === null || current === undefined) { current = undefined; break; }
                                        if (typeof current === 'string') { try { current = JSON.parse(current); } catch (e) { current = undefined; break; } }
                                        current = current[part];
                                    }
                                    varValue = current;
                                }
                                const compValue = edgeRule.value;
                                let conditionMet = false;
                                switch (edgeRule.operator) {
                                    case '==': conditionMet = (String(varValue) === String(compValue)); break;
                                    case '!=': conditionMet = (String(varValue) !== String(compValue)); break;
                                    case 'contains': conditionMet = String(varValue).toLowerCase().includes(String(compValue).toLowerCase()); break;
                                    case '>': conditionMet = Number(varValue) > Number(compValue); break;
                                    case '<': conditionMet = Number(varValue) < Number(compValue); break;
                                    default: conditionMet = (String(varValue) === String(compValue));
                                }
                                if (conditionMet) { logicTargetId = canvasEdge.target; break; }
                            }
                        }
                        if (!logicTargetId && elseTargetId) logicTargetId = elseTargetId;
                    }
                    nextTargetId = logicTargetId || outgoingEdges[0].target;
                } else {
                    nextTargetId = outgoingEdges[0].target;
                }
            } else {
                nextTargetId = null;
            }
        }

        nextNodeId = nextTargetId;
    }

    let hasEnded = false;
    let finalCurrentNodeId = nextNodeId;

    if (!nextNodeId && lastExecutedNode) {
        const lastOutgoingEdges = edges.filter(e => e.source === lastExecutedNode.id);
        const lastHasDirectTransferNext = lastOutgoingEdges.length === 1 && (() => {
          const nextNode = nodes.find(n => n.id === lastOutgoingEdges[0].target);
          return nextNode && nextNode.type === 'apiNode' && (nextNode.data?.actionType === 'Transfer' || nextNode.data?.actionType === 'Agent');
        })();
        const isLastNonInteractive = ['apiNode', 'snippetNode', 'milestoneNode', 'logicNode', 'redirectNode'].includes(lastExecutedNode.type) || 
                                     (lastExecutedNode.type === 'promptNode' && (lastExecutedNode.data?.skipInput === true || (lastExecutedNode.data?.isStatic === true && lastExecutedNode.data?.skipInput !== false) || lastHasDirectTransferNext));
        if (!isLastNonInteractive) {
            finalCurrentNodeId = lastExecutedNode.id;
            hasEnded = false;
        } else if (lastExecutedNode.type === 'apiNode' && lastExecutedNode.data?.actionType === 'Hangup') {
            hasEnded = true;
        } else {
            hasEnded = true;
        }
    } else {
        const currentSession = await prisma.chatSession.findUnique({ where: { id: sessionId } });
        if (currentSession && (currentSession.status === 'awaiting_agent' || currentSession.status === 'agent_connected')) {
            hasEnded = false;
        } else {
            const finalNode = nextNodeId ? nodes.find(n => n.id === nextNodeId) : null;
            if (!nextNodeId || !finalNode) {
                hasEnded = true;
            } else if (finalNode.type === 'apiNode' && finalNode.data?.actionType === 'Hangup') {
                hasEnded = true;
            }
        }
    }

    const finalSession = await prisma.chatSession.findUnique({ where: { id: sessionId } });
    const finalStatus = hasEnded ? 'completed' : ((finalSession && ['awaiting_agent', 'agent_connected'].includes(finalSession.status)) ? finalSession.status : 'active_bot');
    await prisma.chatSession.update({
        where: { id: sessionId },
        data: {
            currentNodeId: finalCurrentNodeId,
            variablesSnapshot: updatedVariables,
            status: finalStatus,
            endedAt: hasEnded ? new Date() : null
        }
    });

    await syncDiscoveredVariables(finalSession.agentId, updatedVariables);

    if (hasEnded && global.io) {
        global.io.to(sessionId).emit('session_terminated', { sessionId });
    }

    if (hasEnded && finalSession && finalSession.channel === 'chat') {
        const durationSeconds = Math.round((new Date().getTime() - new Date(finalSession.startedAt).getTime()) / 1000);
        deductChatSession(sessionId, durationSeconds).catch(err => {
            console.error("Error in background chat session billing:", err);
        });
    }
}

module.exports = {
    executeAgenticFlow
};
