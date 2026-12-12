const prisma = require('../lib/prisma');
const qdrantService = require('./qdrantService');
const { callGroq } = require('./llmService');
const { executeWebhook } = require('./webhookExecutionService');

let wssServer = null;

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

/**
 * Helper to match user text against button/quick-reply labels case-insensitively and substring-wise
 */
function findFlexibleMatch(list, userMsg, getLabel) {
    if (!userMsg || !Array.isArray(list)) return null;
    
    const normalize = (str) => {
        return (str || '')
            .toLowerCase()
            .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?]/g, "")
            .replace(/\s+/g, " ")
            .trim();
    };

    const cleanMsg = normalize(userMsg);
    if (!cleanMsg) return null;
    
    // 1. Exact match
    let matched = list.find(item => {
        const label = normalize(getLabel(item));
        return label && cleanMsg === label;
    });
    if (matched) return matched;
    
    // 2. Substring match
    matched = list.find(item => {
        const label = normalize(getLabel(item));
        return label && (cleanMsg.includes(label) || label.includes(cleanMsg));
    });
    return matched;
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
            current = current[part];
        }
        return current !== undefined ? current : match;
    });
}

/**
 * Execute FixedFlow linearly and return an array of bot messages until input is required
 */
async function executeFixedFlow(sessionId, userMessage, simulatorContext = null) {
    const session = await prisma.chatSession.findUnique({
        where: { id: sessionId },
        include: { agent: true }
    });

    if (!session || session.agent.framework !== 'fixedflow') {
        throw new Error('Invalid session or not a FixedFlow agent');
    }

    let groups = [];
    if (simulatorContext && simulatorContext.groups) {
        groups = simulatorContext.groups;
    } else {
        groups = await prisma.fixedFlowGroup.findMany({
            where: { agentId: session.agent.id },
            orderBy: { sortOrder: 'asc' },
            include: {
                flows: {
                    orderBy: { sortOrder: 'asc' }
                }
            }
        });
    }

    if (groups.length === 0) {
        return [{ role: 'bot', content: 'FixedFlow is empty. Please configure the agent.' }];
    }

    const allFlows = groups.flatMap(g => g.flows);
    let currentNodeId = session.currentNodeId; // Format: flowId|stepIndex
    if (simulatorContext && simulatorContext.activeFlowId && !currentNodeId) {
        currentNodeId = `${simulatorContext.activeFlowId}|0`;
    }
    const isInitialRun = !currentNodeId;

    let currentFlow;
    let stepIndex = 0;

    // Initialization
    if (!currentNodeId) {
        currentFlow = allFlows.find(f => f.isEntryPoint) || allFlows[0];
        if (!currentFlow) return [{ role: 'bot', content: 'Configuration error: No initial flow found.' }];
        stepIndex = 0;
    } else {
        const parts = currentNodeId.split('|');
        if (parts.length === 2) {
            currentFlow = allFlows.find(f => f.id === parts[0]);
            stepIndex = parseInt(parts[1], 10);
        } else {
            currentFlow = allFlows[0];
            stepIndex = 0;
        }
    }

    if (!currentFlow) return [{ role: 'bot', content: 'Configuration error: Current flow not found.' }];

    // Ensure steps are safely parsed array data
    let steps = [];
    try {
        steps = typeof currentFlow.steps === 'string' ? JSON.parse(currentFlow.steps) : (currentFlow.steps || []);
    } catch (e) {
        console.error("Failed parsing flow steps:", e);
        steps = [];
    }

    let updatedVariables = {};
    try {
        const rawVars = (typeof session.variablesSnapshot === 'string' 
            ? JSON.parse(session.variablesSnapshot) 
            : session.variablesSnapshot) || {};
        updatedVariables = { ...rawVars };
    } catch(e) {
        updatedVariables = { ...(session.variablesSnapshot || {}) };
    }

    const botResponses = [];
    let waitingForInput = false;

    // Process User Message against the current waiting step (if any)
    if (userMessage && stepIndex < steps.length && !isInitialRun) {
        const step = steps[stepIndex];
        const d = step.data || {};
        
        if (step.type === 'user_input') {
            let isValid = true;
            let errorMessage = "That doesn't look quite right. Please try again.";

            if (d.validation === 'email' && !userMessage.includes('@')) {
                isValid = false;
                errorMessage = "That doesn't look like a valid email. Please try again.";
            } else if (d.validation === 'phone') {
                const digits = userMessage.replace(/\D/g, '');
                if (digits.length < 7) {
                    isValid = false;
                    errorMessage = "Please provide a valid phone number.";
                }
            } else if (d.validation === 'number' && isNaN(Number(userMessage.trim()))) {
                isValid = false;
                errorMessage = "Please enter a valid number.";
            }

            if (!isValid) {
                botResponses.push({ role: 'bot', content: errorMessage, node_id: step.id });
                waitingForInput = true;
            } else {
                if (d.saveToAttribute) {
                    updatedVariables[d.saveToAttribute] = userMessage;
                }

            let isTransitioning = false;
            
            if (d.useAIPipeline && session.agent.aiPipeline) {
                let pipelineModules = [];
                try {
                    pipelineModules = typeof session.agent.aiPipeline === 'string' ? JSON.parse(session.agent.aiPipeline) : session.agent.aiPipeline;
                } catch(e) {}

                for (const module of pipelineModules) {
                    const moduleId = typeof module === 'string' ? module : module.id;
                    
                    if (moduleId === 'classification') {
                        let targetFlowName = null;
                        try {
                            let availableIntents = [];
                            if (d.intentGroupId) {
                                const group = await prisma.agentIntentGroup.findUnique({ where: { id: d.intentGroupId } });
                                if (group && group.intentIds) {
                                    let ids = typeof group.intentIds === 'string' ? JSON.parse(group.intentIds) : group.intentIds;
                                    availableIntents = await prisma.agentIntent.findMany({ where: { id: { in: ids } } });
                                }
                            } else {
                                availableIntents = await prisma.agentIntent.findMany({ where: { agentId: session.agent.id, useUserInput: true } });
                            }

                            let intentsDescription = '';
                            if (availableIntents.length > 0) {
                                intentsDescription = availableIntents.map(i => {
                                    let vars = typeof i.variations === 'string' ? JSON.parse(i.variations) : (i.variations || []);
                                    if (i.query) vars.unshift(i.query);
                                    let slots = typeof i.slots === 'string' ? JSON.parse(i.slots) : (i.slots || []);
                                    return `Intent: "${i.name}"\nVariations: ${vars.join(', ')}\nSlots: [${slots.map(s => s.variableName).join(', ')}]`;
                                }).join('\n\n');
                            }

                            const otherFlows = allFlows.filter(f => f.id !== currentFlow.id).map(f => f.name);
                            const recentMessages = await prisma.chatMessage.findMany({ where: { sessionId: session.id }, orderBy: { sentAt: 'desc' }, take: 6 });
                            const historyStr = recentMessages.reverse().map(m => `${m.senderType === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n');

                            const textLower = userMessage.toLowerCase().trim();
                            let exactMatchedIntent = null;
                            for (const i of availableIntents) {
                                let vars = typeof i.variations === 'string' ? JSON.parse(i.variations) : (i.variations || []);
                                if (i.query) vars.push(i.query);
                                if (vars.some(v => v && (textLower === v.toLowerCase().trim() || textLower.includes(v.toLowerCase().trim())))) {
                                    exactMatchedIntent = i.name;
                                    break;
                                }
                            }

                            const systemPrompt = `You are a semantic router and data extractor. Analyze the conversation history.

Available Intents:
${intentsDescription || 'None'}

Available Fallback Flows:
[${otherFlows.join(', ')}]

Rules:
1. Determine the user's intent based on the history. ${exactMatchedIntent ? `\nHINT: The user's message exactly matches a variation for "${exactMatchedIntent}". You MUST classify it as "${exactMatchedIntent}" unless there is a strong reason not to.` : ''}
2. If it matches an Available Intent, extract any defined slots from the conversation. Map them to their variable names. If a slot is not found, set its value to null.
3. If it DOES NOT match an Available Intent, but strongly matches an Available Fallback Flow, return the flow name.
4. If neither, return "NONE".

Output ONLY valid JSON in this exact format:
{
  "matched_intent": "intent_name or null",
  "matched_flow": "flow_name or null",
  "slots": { "variable_name": "extracted_value or null" }
}`;

                            const llmResponse = await callGroq([
                                { role: 'system', content: systemPrompt },
                                { role: 'user', content: `History:\n${historyStr}\n\nLatest User Message: ${userMessage}` }
                            ], { temperature: 0.1, agentId: session.agent.id, jsonMode: true });

                            let parsed = { matched_intent: null, matched_flow: null, slots: {} };
                            try { parsed = JSON.parse(llmResponse.trim()); } catch (e) {}

                            if (parsed.matched_intent) {
                                const intent = availableIntents.find(i => i.name === parsed.matched_intent);
                                if (intent) {
                                    if (parsed.slots) {
                                        for (const [k, v] of Object.entries(parsed.slots)) {
                                            if (v !== null) updatedVariables[k] = v;
                                        }
                                    }
                                    
                                    let slotsDef = typeof intent.slots === 'string' ? JSON.parse(intent.slots) : (intent.slots || []);
                                    let missingSlot = slotsDef.find(s => s.isRequired && !updatedVariables[s.variableName]);
                                    
                                    if (missingSlot) {
                                        botResponses.push({ role: 'bot', content: missingSlot.promptQuestion || `Please provide ${missingSlot.entityName}`, node_id: step.id });
                                        isTransitioning = true;
                                        break;
                                    } else {
                                        if (intent.replyType === 'FLOW' && intent.replyFlowName) {
                                            targetFlowName = intent.replyFlowName;
                                        } else if (intent.replyType === 'TEXT') {
                                            botResponses.push({ role: 'bot', content: intent.replyText, node_id: step.id });
                                        } else if (intent.replyType === 'DIALOG') {
                                            let dialog = typeof intent.replyDialog === 'string' ? JSON.parse(intent.replyDialog) : intent.replyDialog;
                                            if (dialog && dialog.text) {
                                                botResponses.push({ role: 'bot', content: dialog.text, node_id: step.id });
                                            }
                                        }
                                    }
                                }
                            }

                            if (!isTransitioning && !parsed.matched_intent && parsed.matched_flow && parsed.matched_flow !== 'NONE') {
                                targetFlowName = parsed.matched_flow;
                            }

                            if (targetFlowName) {
                                const targetFlow = allFlows.find(f => f.name.toLowerCase() === targetFlowName.toLowerCase());
                                if (targetFlow) {
                                    currentFlow = targetFlow;
                                    try { steps = typeof currentFlow.steps === 'string' ? JSON.parse(currentFlow.steps) : (currentFlow.steps || []); } catch (e) { steps = []; }
                                    stepIndex = 0;
                                    isTransitioning = true;
                                    break;
                                }
                            }
                        } catch (e) {
                            console.error('Classification error', e);
                        }
                    }
                    else if (moduleId === 'cognitive_search') {
                        const searchStrategy = module.cognitiveSearchType || 'last_flow_point';
                        let searchQuery = userMessage;
                        
                        if (searchStrategy === 'full_history') {
                            try {
                                const recentMessages = await prisma.chatMessage.findMany({
                                    where: { sessionId: session.id },
                                    orderBy: { sentAt: 'desc' },
                                    take: 6
                                });
                                const historyStr = recentMessages.reverse().map(m => `${m.senderType === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n');
                                const systemPrompt = `Given the following conversation history, rewrite the user's latest message into a standalone question that can be used to search a knowledge base. Output ONLY the rewritten question.`;
                                const llmResponse = await callGroq([
                                    { role: 'system', content: systemPrompt },
                                    { role: 'user', content: `History:\n${historyStr}\n\nLatest User Message: ${userMessage}` }
                                ], { temperature: 0.3, agentId: session.agent.id });
                                
                                if (llmResponse && llmResponse.trim().length > 0) {
                                    searchQuery = llmResponse.trim();
                                }
                            } catch (e) { console.error('Condensation error', e); }
                        }
                        
                        try {
                            const matches = await qdrantService.searchKnowledge(session.agent.id, searchQuery, 3);
                            if (matches && matches.length > 0) {
                                const contextStr = matches.map(m => `Title: ${m.title}\nContent: ${m.content}`).join('\n\n');
                                updatedVariables['KNOWLEDGE_BASE_CONTEXT'] = contextStr;
                            } else {
                                updatedVariables['KNOWLEDGE_BASE_CONTEXT'] = "No relevant knowledge found.";
                            }
                        } catch (e) { console.error('Qdrant error', e); }
                    }
                    else if (moduleId === 'prompt') {
                        if (module.promptId) {
                            try {
                                const template = await prisma.agentPromptTemplate.findUnique({
                                    where: { id: module.promptId }
                                });
                                if (template) {
                                    const interpolatedPrompt = interpolateVariables(template.prompt, updatedVariables);
                                    const llmResponse = await callGroq([
                                        { role: 'system', content: interpolatedPrompt },
                                        { role: 'user', content: userMessage }
                                    ], { 
                                        model: template.model,
                                        temperature: template.temperature,
                                        maxTokens: template.maxTokens,
                                        agentId: session.agent.id
                                    });
                                    updatedVariables['last_ai_response'] = llmResponse;
                                    botResponses.push({ role: 'bot', content: llmResponse, node_id: step.id });
                                }
                            } catch(e) { console.error('Pipeline Prompt error', e); }
                        }
                    }
                }
            }

            if (!isTransitioning && isValid) {
                stepIndex++;
            }
            } // Close isValid else block
        } else if (step.type === 'quick_reply') {
            if (d.saveToVariable) {
                updatedVariables[d.saveToVariable] = userMessage;
            }
            
            // Check if the reply they selected has a target flow
            const selectedReply = findFlexibleMatch(d.replies || [], userMessage, r => r.label);
            if (selectedReply && selectedReply.target) {
                const targetFlow = allFlows.find(f => f.name === selectedReply.target);
                if (targetFlow) {
                    currentFlow = targetFlow;
                    try {
                        steps = typeof currentFlow.steps === 'string' ? JSON.parse(currentFlow.steps) : (currentFlow.steps || []);
                    } catch(e) { steps = []; }
                    stepIndex = 0; // Seamlessly jump to the new flow
                } else {
                    stepIndex++;
                }
            } else if (selectedReply) {
                stepIndex++;
            } else {
                // No match - re-prompt
                const fallbackText = d.fallbackMessage || "I didn't quite catch that. Please choose one of the options below:";
                botResponses.push({ 
                    role: 'bot', 
                    content: JSON.stringify({ type: 'quick_reply', text: fallbackText, replies: d.replies }),
                    node_id: step.id 
                });
                waitingForInput = true;
            }
        } else if (step.type === 'text' && d.buttons?.length > 0) {
            // Find if the clicked text button has a target
            const clickedBtn = findFlexibleMatch(d.buttons || [], userMessage, b => b.label);
            if (clickedBtn && clickedBtn.target) {
                const targetFlow = allFlows.find(f => f.name === clickedBtn.target);
                if (targetFlow) {
                    currentFlow = targetFlow;
                    try { steps = typeof currentFlow.steps === 'string' ? JSON.parse(currentFlow.steps) : (currentFlow.steps || []); } catch(e) { steps = []; }
                    stepIndex = 0;
                } else { stepIndex++; }
            } else if (clickedBtn) {
                stepIndex++;
            } else {
                // No match - re-prompt
                const fallbackText = d.fallbackMessage || "I didn't quite catch that. Please choose one of the options below:";
                botResponses.push({ 
                    role: 'bot', 
                    content: JSON.stringify({ type: 'text', text: fallbackText, buttons: d.buttons }),
                    node_id: step.id 
                });
                waitingForInput = true;
            }
        } else if (step.type === 'gallery' && d.cards?.some(c => c.buttonLabel)) {
            // Find if the clicked gallery button has a target
            let targetFlowName = null;
            let clickedBtn = null;
            for (const c of d.cards) {
                if (!c.buttonLabel) continue;
                const matched = findFlexibleMatch([c], userMessage, b => b.buttonLabel);
                if (matched) {
                    clickedBtn = matched;
                    if (matched.buttonType === 'flow' && matched.buttonTarget) {
                        targetFlowName = matched.buttonTarget;
                    }
                    break;
                }
            }
            if (targetFlowName) {
                const targetFlow = allFlows.find(f => f.name.toLowerCase() === targetFlowName.toLowerCase());
                if (targetFlow) {
                    currentFlow = targetFlow;
                    try { steps = typeof currentFlow.steps === 'string' ? JSON.parse(currentFlow.steps) : (currentFlow.steps || []); } catch(e) { steps = []; }
                    stepIndex = 0;
                } else { stepIndex++; }
            } else if (clickedBtn) {
                stepIndex++;
            } else {
                // No match - re-prompt
                botResponses.push({ role: 'bot', content: JSON.stringify({ type: 'gallery', cards: d.cards || [] }), node_id: step.id });
                waitingForInput = true;
            }
        }
    }

    // Loop through steps until we hit a wait state
    let executionCycles = 0;
    while (stepIndex < steps.length && !waitingForInput) {
        if (++executionCycles > 200) {
            console.error(`[FixedFlowEngine] Infinite loop detected for session ${sessionId}. Aborting execution.`);
            botResponses.push({ role: 'system', content: 'Flow execution halted due to an infinite loop.' });
            break;
        }
        
        const step = steps[stepIndex];
        if (!step) {
            stepIndex++;
            continue;
        }
        const d = step.data || {};

        if (step.type === 'text') {
            const outText = interpolateVariables(d.text, updatedVariables);
            if (d.buttons && d.buttons.length > 0) {
                botResponses.push({ 
                    role: 'bot', 
                    content: JSON.stringify({ type: 'text', text: outText, buttons: d.buttons }),
                    node_id: step.id 
                });
                waitingForInput = true;
            } else {
                botResponses.push({ role: 'bot', content: outText, node_id: step.id });
                stepIndex++;
            }
        } 
        else if (step.type === 'quick_reply') {
            botResponses.push({ 
                role: 'bot', 
                content: JSON.stringify({ type: 'quick_reply', text: interpolateVariables(d.question, updatedVariables), replies: d.replies }),
                node_id: step.id 
            });
            waitingForInput = true;
        }
        else if (step.type === 'user_input') {
            const interpolatedQuestion = interpolateVariables(d.question || 'Please enter value:', updatedVariables);
            const contentPayload = d.validation 
                ? JSON.stringify({ type: 'user_input', text: interpolatedQuestion, validation: d.validation })
                : interpolatedQuestion;
            botResponses.push({ role: 'bot', content: contentPayload, node_id: step.id });
            waitingForInput = true;
        }
        else if (step.type === 'image') {
            const imgSrc = d.sourceType === 'upload' ? d.base64 : d.url;
            if (imgSrc) {
                botResponses.push({ role: 'bot', content: JSON.stringify({ type: 'image', url: imgSrc }), node_id: step.id });
            }
            stepIndex++;
        }
        else if (step.type === 'gallery') {
            botResponses.push({ role: 'bot', content: JSON.stringify({ type: 'gallery', cards: d.cards || [] }), node_id: step.id });
            if (d.cards && d.cards.some(c => c.buttonLabel)) {
                waitingForInput = true;
            } else {
                stepIndex++;
            }
        }
        else if (step.type === 'if_else') {
            const conditions = d.conditions || [{
                variableName: d.variableName,
                operator: d.operator,
                value: d.value
            }];
            const matchType = d.matchType || 'AND';
            
            let finalConditionMet = conditions.length > 0 ? (matchType === 'AND' ? true : false) : false;

            for (const cond of conditions) {
                const cleanCheckName = (cond.variableName||'').replace(/[{}]/g, '');
                const varVal = updatedVariables[cleanCheckName]; 
                const compVal = cond.value; 
                let conditionMet = false;

                switch(cond.operator) {
                    case '==': conditionMet = (varVal == compVal); break;
                    case '!=': conditionMet = (varVal != compVal); break;
                    case '<': conditionMet = (Number(varVal) < Number(compVal)); break;
                    case '>': conditionMet = (Number(varVal) > Number(compVal)); break;
                    case '<=': conditionMet = (Number(varVal) <= Number(compVal)); break;
                    case '>=': conditionMet = (Number(varVal) >= Number(compVal)); break;
                    case 'Is Set': conditionMet = (varVal !== undefined && varVal !== null && varVal !== ''); break;
                    case 'Is Not Set': conditionMet = (!varVal); break;
                    case 'Like': conditionMet = (String(varVal).toLowerCase().includes(String(compVal).toLowerCase())); break;
                }

                if (matchType === 'AND') {
                    finalConditionMet = finalConditionMet && conditionMet;
                } else {
                    finalConditionMet = finalConditionMet || conditionMet;
                }
            }

            if (finalConditionMet && d.targetFlowName) {
                const targetFlow = allFlows.find(f => f.name === d.targetFlowName);
                if (targetFlow) {
                    currentFlow = targetFlow;
                    // Safely re-parse array elements for the target destination pointer
                    try {
                        steps = typeof currentFlow.steps === 'string' ? JSON.parse(currentFlow.steps) : (currentFlow.steps || []);
                    } catch(e) { steps = []; }
                    stepIndex = 0;
                    continue; 
                }
            }
            stepIndex++;
        }
        else if (step.type === 'flow_point') {
            const targetFlow = allFlows.find(f => f.name === d.targetFlowName);
            if (targetFlow) {
                currentFlow = targetFlow;
                try {
                    steps = typeof currentFlow.steps === 'string' ? JSON.parse(currentFlow.steps) : (currentFlow.steps || []);
                } catch(e) { steps = []; }
                const targetIndex = typeof d.targetStepIndex !== 'undefined' ? parseInt(d.targetStepIndex) : 0;
                stepIndex = isNaN(targetIndex) ? 0 : targetIndex;
                continue;
            }
            stepIndex++;
        }
        else if (step.type === 'variable') {
            if (d.varName && d.val) {
                let parsedVal = interpolateVariables(d.val, updatedVariables);
                if (/[+\-*/]/.test(parsedVal) && /\d/.test(parsedVal)) { 
                    let mathReadyVal = parsedVal.replace(/[a-zA-Z]/g, '').trim();
                    try { parsedVal = Function('"use strict";return (' + mathReadyVal + ')')(); } catch(e){} 
                }
                const cleanKey = d.varName.replace(/[{}]/g, '');
                updatedVariables[cleanKey] = parsedVal;
            }
            stepIndex++;
        }
        else if (step.type === 'snippet') {
            if (d.snippetId) {
                try {
                    const snippet = await prisma.agentSnippet.findUnique({ where: { id: d.snippetId } });
                    if (snippet && snippet.code) {
                        const func = new Function('params', snippet.code + '\n return typeof execute === "function" ? execute(params) : null;');
                        const result = await Promise.resolve(func(updatedVariables));
                        if (result && typeof result === 'object' && !Array.isArray(result)) {
                            updatedVariables = { ...updatedVariables, ...result };
                        }
                    }
                } catch (err) {
                    console.error('[Snippet Execution Error]', err);
                }
            }
            stepIndex++;
        }
        else if (step.type === 'json_api') {
            let responseText = '';
            
            let logEntry = {
                id: `exec_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
                timestamp: new Date().toLocaleString(),
                nodeName: d.label || 'JSON API Step',
                method: d.method || 'POST',
                url: d.url || '',
                payload: '{}',
                response: '',
                statusCode: 200,
                latency: '0ms'
            };

            if (d.mode === 'mock') {
                responseText = d.mockResponse || '';
                logEntry.response = responseText;
                logEntry.latency = '0ms (mock)';
            } else {
                try {
                    const webhookConfig = {
                        url: d.url,
                        method: d.method,
                        queryParams: d.webhookQuery,
                        headers: d.webhookHeaders,
                        authType: d.webhookAuthType,
                        authBasicUsername: d.webhookAuthBasicUsername,
                        authBasicPassword: d.webhookAuthBasicPassword,
                        authBearerToken: d.webhookAuthBearerToken,
                        bodyType: d.webhookBodyType,
                        bodyJson: d.webhookBodyJson
                    };
                    const result = await executeWebhook(webhookConfig, updatedVariables);
                    responseText = result.response || '';
                    
                    logEntry.url = result.finalUrl;
                    logEntry.payload = result.finalPayload;
                    logEntry.latency = result.latency;
                    logEntry.statusCode = result.status;
                    logEntry.response = result.response;
                } catch (e) {
                    responseText = `{"error": "${e.message}"}`;
                    logEntry.statusCode = 500;
                    logEntry.response = responseText;
                }
            }
            
            let existingLogs = [];
            try {
                existingLogs = JSON.parse(updatedVariables._api_logs || '[]');
            } catch (err) {}
            existingLogs.push(logEntry);
            updatedVariables._api_logs = JSON.stringify(existingLogs);

            if (d.param) {
                const cleanKey = d.param.replace(/[{}]/g, '');
                updatedVariables[cleanKey] = responseText;
            }
            stepIndex++;
        }
        else if (step.type === 'end_conversation') {
            if (d.farewellMessage && d.farewellMessage.trim() !== '') {
                const processedMsg = interpolateVariables(d.farewellMessage, updatedVariables);
                botResponses.push({ 
                    role: 'bot', 
                    content: processedMsg,
                    node_id: step.id
                });
            }
            waitingForInput = false;
            stepIndex = 9999;
            continue;
        }
        else if (step.type === 'transfer_to_agent') {
            await prisma.chatSession.update({
                where: { id: sessionId },
                data: {
                    status: 'awaiting_agent',
                    currentPoolId: d.agentPoolId || null
                }
            });
            const randomSecs = Math.floor(Math.random() * (180 - 60 + 1)) + 60;
            const displayMin = Math.floor(randomSecs / 60);
            const displaySec = randomSecs % 60;
            const formattedTime = `${displayMin}:${displaySec < 10 ? '0' : ''}${displaySec}`;

            botResponses.push({ 
                role: 'system', 
                content: `🔀 Connecting you to a live support representative... (Estimated wait time: ~${formattedTime} mins)`, 
                node_id: step.id 
            });

            // 📡 Push real-time alert to ALL connected LiveChat staff
            if (global.io) {
                const sessionForChannel = await prisma.chatSession.findUnique({ where: { id: sessionId }, select: { channel: true } });
                const resolvedChannel = sessionForChannel?.channel || 'chat';
                global.io.emit('new_session_awaiting', {
                    sessionId,
                    poolId: d.agentPoolId || null,
                    channel: resolvedChannel
                });
                console.log(`📡 [WS Emit] Broadcasted new_session_awaiting (fixedFlow) for session: ${sessionId}`);

                const { pushNotifyAgents } = require('./fcmService');
                if (d.agentPoolId) {
                    pushNotifyAgents(d.agentPoolId, sessionId, resolvedChannel).catch(() => {});
                }
            }

            waitingForInput = true;
            stepIndex++;
        }
        else if (step.type === 'agent') {
            const agentMName = d.agentName || 'Agent M'; 
            const agentMAgent = await prisma.agentMAgent.findFirst({
                where: { name: agentMName, agentId: session.agent.id }
            });

            if (!agentMAgent) {
                botResponses.push({ role: 'system', content: `Agent M configuration missing: ${agentMName}`, node_id: step.id });
                waitingForInput = true;
                break;
            }

            const masterAgent = await prisma.agentMAgent.findFirst({
                where: { name: 'Master_agent', agentId: session.agent.id }
            });

            const promptInput = userMessage || "Hello";
            
            let systemInstruction = '';
            if (masterAgent && agentMName !== 'Master_agent') {
                systemInstruction += `[GLOBAL INSTRUCTIONS]\n${masterAgent.prompt}\n\n[ROLE SPECIFIC INSTRUCTIONS]\n`;
            }
            systemInstruction += agentMAgent.prompt;
            let toolsList = agentMAgent.tools || [];
            if (typeof toolsList === 'string') {
                try { toolsList = JSON.parse(toolsList); } catch(e) { toolsList = []; }
            }

            if (toolsList.includes('transition')) {
                const currentFlowName = currentFlow?.name || 'Unknown';
                const otherFlows = allFlows.filter(f => f.name.toLowerCase() !== currentFlowName.toLowerCase()).map(f => f.name);
                systemInstruction += `\n\n[SYSTEM TOOL INSTRUCTION]: You are currently inside the flow: "${currentFlowName}". DO NOT transition to the current flow. \n- If the user's intent clearly matches one of the OTHER available flows: [${otherFlows.join(', ')}], you MUST output EXACTLY: {"transition": "Exact Flow Name"}\n- If the user explicitly asks to exit, end the conversation, or says they are completely done, output EXACTLY: {"transition": "END"}`;
            }

            if (toolsList.includes('cognitive_search') || toolsList.includes('knowledge_base')) {
                try {
                    // OPTION 1: Router LLM Call
                    const routerPrompt = `Does the following user message require looking up factual information or internal documentation? Answer ONLY "YES" or "NO". Message: "${promptInput}"`;
                    const routerResponse = await callGroq([{ role: 'user', content: routerPrompt }], { 
                        model: 'gemini-3.5-flash', 
                        maxTokens: 5, 
                        temperature: 0,
                        agentId: session.agent.id
                    });

                    const isRouterYes = routerResponse.trim().toUpperCase().includes('YES');
                    const matches = await qdrantService.searchKnowledge(session.agent.id, promptInput, 3);
                    
                    // Hybrid logic: score >= 0.48 if router says YES, score >= 0.60 if router says NO
                    const threshold = isRouterYes ? 0.48 : 0.60;
                    const validMatches = (matches || []).filter(m => m.score >= threshold);

                    if (validMatches && validMatches.length > 0) {
                        const contextStr = validMatches.map(m => `Title: ${m.title}\nContent: ${m.content}`).join('\n\n');
                        systemInstruction += `\n\n[KNOWLEDGE BASE CONTEXT]\nUse the following verified knowledge base snippets to answer the user's query if relevant. If it is not relevant to their question, ignore it.\n\n${contextStr}`;
                    }
                } catch (err) {
                    console.error('[Qdrant FixedFlow Injection Error]', err);
                }
            }

            const fullPrompt = `${systemInstruction}\n\nUser: ${promptInput}\nAssistant:`;

            try {
                const llmResponse = await callGroq([
                    { role: 'system', content: systemInstruction },
                    { role: 'user', content: promptInput }
                ], {
                    model: agentMAgent.model || 'gemini-3.5-flash',
                    temperature: agentMAgent.temperature ?? 0.7,
                    maxTokens: agentMAgent.maxTokens ?? 200,
                    topP: agentMAgent.topP ?? 0.9,
                    stopSequences: agentMAgent.stopSequence || undefined,
                    agentId: session.agent.id
                });

                let isTransitioning = false;
                if (toolsList.includes('transition')) {
                    let transitionTarget = null;
                    const match = llmResponse.match(/"transition"\s*:\s*"([^"]+)"/i);
                    if (match) {
                        transitionTarget = match[1];
                    } else {
                        try {
                            const parsed = JSON.parse(llmResponse);
                            if (parsed && parsed.transition) transitionTarget = parsed.transition;
                        } catch(e) {}
                    }

                    if (transitionTarget) {
                        const normalizedTarget = transitionTarget.toLowerCase().replace(/[-_]/g, ' ').trim();
                            if (normalizedTarget === 'end' || normalizedTarget === 'exit') {
                                waitingForInput = false;
                                stepIndex = 9999; 
                                continue;
                            }
                            const targetFlow = allFlows.find(f => {
                                const normalizedFlow = f.name.toLowerCase().replace(/[-_]/g, ' ').trim();
                                return normalizedFlow === normalizedTarget || normalizedFlow.includes(normalizedTarget) || normalizedTarget.includes(normalizedFlow);
                            });
                            if (targetFlow) {
                                currentFlow = targetFlow;
                                try {
                                    steps = typeof currentFlow.steps === 'string' ? JSON.parse(currentFlow.steps) : (currentFlow.steps || []);
                                } catch(e) { steps = []; }
                                stepIndex = 0;
                                isTransitioning = true;
                                continue; 
                            }
                    }
                }

                if (!isTransitioning) {
                    botResponses.push({ role: 'bot', content: llmResponse, node_id: step.id });
                    waitingForInput = true;
                }
            } catch (err) {
                console.error("Agent M LLM Error:", err);
                botResponses.push({ role: 'bot', content: 'Error communicating with local AI model.', node_id: step.id });
                waitingForInput = true;
            }
        }
        else if (step.type === 'llm_prompt') {
            try {
                let promptString = '';
                let config = {};
                let postProcessingSnippetId = null;

                if (d.promptTemplateId) {
                    const template = await prisma.agentPromptTemplate.findUnique({
                        where: { id: d.promptTemplateId }
                    });
                    if (template) {
                        promptString = template.prompt;
                        postProcessingSnippetId = template.postProcessingSnippetId;
                        config = {
                            model: template.model,
                            temperature: template.temperature,
                            maxTokens: template.maxTokens,
                            topP: template.topP,
                            stopSequences: template.stopSequence || undefined,
                            agentId: session.agent.id
                        };
                    } else {
                        promptString = d.prompt || '';
                        config = {
                            model: d.model,
                            temperature: d.temperature,
                            maxTokens: d.maxTokens,
                            topP: d.topP,
                            stopSequences: d.stopSequence || d.stopSequences || undefined,
                            agentId: session.agent.id
                        };
                    }
                } else {
                    promptString = d.prompt || '';
                    config = {
                        model: d.model,
                        temperature: d.temperature,
                        maxTokens: d.maxTokens,
                        topP: d.topP,
                        stopSequences: d.stopSequence || d.stopSequences || undefined,
                        agentId: session.agent.id
                    };
                }

                if (promptString) {
                    let interpolatedPrompt = interpolateVariables(promptString, updatedVariables);

                    if (d.enableKnowledgeBase) {
                        try {
                            const routerPrompt = `Does the following user message require looking up factual information or internal documentation? Answer ONLY "YES" or "NO". Message: "${userMessage}"`;
                            const routerResponse = await callGroq([{ role: 'user', content: routerPrompt }], { 
                                model: 'gemini-3.5-flash', 
                                maxTokens: 5, 
                                temperature: 0,
                                agentId: session.agent.id
                            });

                            const isRouterYes = routerResponse.trim().toUpperCase().includes('YES');
                            const matches = await qdrantService.searchKnowledge(session.agent.id, userMessage, 3);
                            
                            // Hybrid logic: score >= 0.48 if router says YES, score >= 0.60 if router says NO
                            const threshold = isRouterYes ? 0.48 : 0.60;
                            const validMatches = (matches || []).filter(m => m.score >= threshold);

                            if (validMatches && validMatches.length > 0) {
                                const contextStr = validMatches.map(m => `Title: ${m.title}\nContent: ${m.content}`).join('\n\n');
                                interpolatedPrompt += `\n\n[KNOWLEDGE BASE CONTEXT]\nUse the following verified knowledge base snippets to answer the user's query if relevant. If it is not relevant to their question, ignore it.\n\n${contextStr}`;
                            }
                        } catch (err) {
                            console.error('[Qdrant FixedFlow LLM Prompt Injection Error]', err);
                        }
                    }

                    const messages = [{ role: 'system', content: interpolatedPrompt }, { role: 'user', content: userMessage || '' }];
                    
                    let llmResponse = await callGroq(messages, config);
                    
                    // Approximate tokens used (Groq API response length + prompt length) / 4
                    const approxTokens = Math.ceil((interpolatedPrompt.length + (userMessage || '').length + llmResponse.length) / 4);
                    if (d.promptTemplateId && approxTokens > 0) {
                        try {
                            await prisma.agentPromptTemplate.update({
                                where: { id: d.promptTemplateId },
                                data: { tokensUsed: { increment: approxTokens } }
                            });
                        } catch (e) {
                            console.error('Failed to increment tokens in engine:', e);
                        }
                    }
                    
                    // Save response to variable if configured
                    if (d.saveVariable) {
                        updatedVariables[d.saveVariable] = llmResponse;
                    }

                    // Post-processing
                    if (postProcessingSnippetId) {
                        const snippet = await prisma.agentSnippet.findUnique({ where: { id: postProcessingSnippetId } });
                        if (snippet && snippet.code) {
                            try {
                                const func = new Function('params', snippet.code + '\n return typeof execute === "function" ? execute(params) : null;');
                                const result = await Promise.resolve(func({ ...updatedVariables, response: llmResponse }));
                                if (result && typeof result === 'object' && !Array.isArray(result)) {
                                    updatedVariables = { ...updatedVariables, ...result };
                                }
                            } catch (err) {
                                console.error('[Post-Processing Snippet Error]', err);
                            }
                        }
                    } else {
                        // Default behavior: just output the bot message
                        if (d.showUser !== false) {
                            botResponses.push({ role: 'bot', content: llmResponse, node_id: step.id });
                        }
                    }
                }
            } catch (err) {
                console.error("LLM Prompt Node Error:", err);
                botResponses.push({ role: 'bot', content: 'Error communicating with AI service.', node_id: step.id });
            }
            stepIndex++;
        }
        else {
            stepIndex++;
        }
    }

    // 💡 BUGFIX SAFETY GUARD: If flow completes, gracefully auto-close or truncate loop constraints
    let finalNodePointer = `${currentFlow.id}|${stepIndex}`;
    if (stepIndex === 9999) {
        botResponses.push({ role: 'system', content: 'Flow sequence completed.' });
    } else if (!waitingForInput && stepIndex >= steps.length) {
        // Set index position marker back to the end block or reset to avoid throwing index undefined errors
        finalNodePointer = `${currentFlow.id}|${steps.length}`;
        if (botResponses.length === 0) {
            botResponses.push({ role: 'bot', content: 'Thank you for chatting with us! Is there anything else I can help you with?' });
        }
    }

    const updateData = {
        currentNodeId: finalNodePointer,
        variablesSnapshot: updatedVariables
    };
    if (stepIndex === 9999) {
        updateData.endedAt = new Date();
    }

    // Save clean normalized state values safely inside the DB instance link
    await prisma.chatSession.update({
        where: { id: sessionId },
        data: updateData
    });

    // Sync newly discovered variables from execution snapshot to database
    await syncDiscoveredVariables(session.agent.id, updatedVariables);

    return botResponses;
}

module.exports = {
    executeFixedFlow
};