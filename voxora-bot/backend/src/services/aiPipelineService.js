const prisma = require('../lib/prisma');
const { callGroq } = require('./llmService');
const qdrantService = require('./qdrantService');
const { interpolateVariables } = require('./webhookExecutionService');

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

async function executePipeline(agentId, userText, intentGroupId = null, history = [], currentVariables = {}) {
  const startTime = Date.now();
  const debugMeta = {
    modulesChecked: [],
    matchedIntent: null,
    confidence: null,
    latencyMs: 0,
    finalModule: null
  };
  
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    include: { intents: true, promptTemplates: true }
  });

  if (!agent) throw new Error('Agent not found');

  let pipeline = [];
  try { pipeline = typeof agent.aiPipeline === 'string' ? JSON.parse(agent.aiPipeline) : agent.aiPipeline; } catch (e) {}

  if (!Array.isArray(pipeline) || pipeline.length === 0) {
    debugMeta.latencyMs = Date.now() - startTime;
    return { type: 'TEXT', content: "I'm sorry, my AI execution pipeline is not configured.", _debug: debugMeta };
  }

  for (const module of pipeline) {
    const moduleId = typeof module === 'string' ? module : module.id;
    console.log(`[AI Pipeline] Checking module: ${moduleId}`);
    debugMeta.modulesChecked.push(moduleId);

    // --- MODULE 1: CLASSIFICATION (Intents & Slots) ---
    if (moduleId === 'classification') {
      let intents = agent.intents || [];
      if (intentGroupId) {
        const group = await prisma.agentIntentGroup.findUnique({ where: { id: intentGroupId } });
        if (group && group.intentIds) {
          let ids = typeof group.intentIds === 'string' ? JSON.parse(group.intentIds) : group.intentIds;
          if (Array.isArray(ids)) intents = intents.filter(i => ids.includes(i.id));
        }
      }

      if (intents.length > 0) {
        let intentsDescription = intents.map(i => {
          let vars = typeof i.variations === 'string' ? JSON.parse(i.variations) : (i.variations || []);
          if (i.query) vars.unshift(i.query);
          let slots = typeof i.slots === 'string' ? JSON.parse(i.slots) : (i.slots || []);
          return `Intent: "${i.name}"\nVariations: ${vars.join(', ')}\nSlots: [${slots.map(s => s.variableName).join(', ')}]`;
        }).join('\n\n');

        const textLower = userText.toLowerCase().trim();
        let exactMatchedIntent = null;
        for (const i of intents) {
          let vars = typeof i.variations === 'string' ? JSON.parse(i.variations) : (i.variations || []);
          if (i.query) vars.push(i.query);
          if (vars.some(v => v && (textLower === v.toLowerCase().trim() || textLower.includes(v.toLowerCase().trim())))) {
            exactMatchedIntent = i.name;
            break;
          }
        }

        const historyStr = history.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n');

        const systemPrompt = `You are a semantic router and data extractor. Analyze the conversation history.

Available Intents:
${intentsDescription || 'None'}

Rules:
1. Determine the user's intent based on the history. ${exactMatchedIntent ? `\nHINT: The user's message exactly matches a variation for "${exactMatchedIntent}". You MUST classify it as "${exactMatchedIntent}" unless there is a strong reason not to.` : ''}
2. If it matches an Available Intent, extract any defined slots from the conversation. Map them to their variable names. If a slot is not found, set its value to null.
3. If it DOES NOT match an Available Intent, return "NONE" for matched_intent.

Output ONLY valid JSON in this exact format:
{
  "matched_intent": "intent_name or null",
  "slots": { "variable_name": "extracted_value or null" }
}`;

        try {
          const llmResponse = await callGroq([
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `History:\n${historyStr}\n\nLatest User Message: ${userText}` }
          ], { temperature: 0.1, agentId: agent.id, jsonMode: true });

          let parsed = { matched_intent: null, slots: {} };
          try { parsed = JSON.parse(llmResponse.trim()); } catch (e) {}

          if (parsed.matched_intent) {
            const matchedIntent = intents.find(i => i.name === parsed.matched_intent);
            if (matchedIntent) {
              console.log(`[AI Pipeline] Matched Intent: ${matchedIntent.name}`);
              debugMeta.matchedIntent = matchedIntent.name;
              debugMeta.confidence = 1.0;
              debugMeta.finalModule = 'classification';
              
              // Apply slots
              let updatedVars = { ...currentVariables };
              if (parsed.slots) {
                for (const [k, v] of Object.entries(parsed.slots)) {
                  if (v !== null) updatedVars[k] = v;
                }
              }

              // Check required slots
              let slotsDef = typeof matchedIntent.slots === 'string' ? JSON.parse(matchedIntent.slots) : (matchedIntent.slots || []);
              let missingSlot = slotsDef.find(s => s.isRequired && !updatedVars[s.variableName]);

              if (missingSlot) {
                debugMeta.latencyMs = Date.now() - startTime;
                await syncDiscoveredVariables(agentId, updatedVars);
                return { type: 'SLOT_PROMPT', content: missingSlot.promptQuestion || `Please provide ${missingSlot.entityName}`, slots: updatedVars, _debug: debugMeta };
              } else {
                debugMeta.latencyMs = Date.now() - startTime;
                await syncDiscoveredVariables(agentId, updatedVars);
                if (matchedIntent.replyType === 'FLOW') {
                  return { type: 'FLOW', flowName: matchedIntent.replyFlowName, slots: updatedVars, _debug: debugMeta };
                } else if (matchedIntent.replyType === 'DIALOG') {
                  let parsedDialog = matchedIntent.replyDialog;
                  if (typeof parsedDialog === 'string') parsedDialog = JSON.parse(parsedDialog);
                  return { type: 'DIALOG', dialog: parsedDialog, slots: updatedVars, _debug: debugMeta };
                } else {
                  return { type: 'TEXT', content: matchedIntent.replyText || "Intent matched.", slots: updatedVars, _debug: debugMeta };
                }
              }
            }
          }
        } catch (err) {
          console.error("Classification LLM Error:", err);
        }
      }
    }

    // --- MODULE 3: COGNITIVE SEARCH ---
    if (moduleId === 'cognitive_search') {
      console.log(`[AI Pipeline] Cognitive Search processing...`);
      const searchStrategy = module.cognitiveSearchType || 'last_flow_point';
      let searchQuery = userText;
      
      if (searchStrategy === 'full_history') {
        try {
          const historyStr = history.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n');
          const systemPrompt = `Given the following conversation history, rewrite the user's latest message into a standalone question that can be used to search a knowledge base. Output ONLY the rewritten question.`;
          const llmResponse = await callGroq([
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `History:\n${historyStr}\n\nLatest User Message: ${userText}` }
          ], { temperature: 0.3, agentId: agentId });
          
          if (llmResponse && llmResponse.trim().length > 0) {
            searchQuery = llmResponse.trim();
          }
        } catch (e) { console.error('Condensation error', e); }
      }
      
      try {
        const matches = await qdrantService.searchKnowledge(agentId, searchQuery, 3);
        if (matches && matches.length > 0) {
          const contextStr = matches.map(m => `Title: ${m.title}\nContent: ${m.content}`).join('\n\n');
          currentVariables['KNOWLEDGE_BASE_CONTEXT'] = contextStr;
        } else {
          currentVariables['KNOWLEDGE_BASE_CONTEXT'] = "No relevant knowledge found.";
        }
      } catch (e) { console.error('Qdrant error', e); }
      
      debugMeta.modulesChecked.push('cognitive_search');
    }

    // --- MODULE 4: GLOBAL PROMPT ---
    if (moduleId === 'prompt') {
      console.log(`[AI Pipeline] LLM Prompt processing...`);
      const targetPromptId = module.promptId || module.promptTemplateId;
      const template = agent.promptTemplates.find(t => t.id === targetPromptId) || agent.promptTemplates[0];
      const globalPromptTemplate = template?.prompt || "You are a helpful AI assistant.";
      const globalPrompt = interpolateVariables(globalPromptTemplate, currentVariables);
      const messages = [
        { role: 'system', content: globalPrompt },
        { role: 'user', content: userText }
      ];
      try {
        const reply = await callGroq(messages, {
          model: template?.model,
          temperature: template?.temperature,
          maxTokens: template?.maxTokens,
          topP: template?.topP,
          agentId: agent.id
        });
        debugMeta.finalModule = 'prompt';
        debugMeta.latencyMs = Date.now() - startTime;
        currentVariables['last_ai_response'] = reply;
        await syncDiscoveredVariables(agentId, currentVariables);
        return { type: 'TEXT', content: reply, slots: currentVariables, _debug: debugMeta };
      } catch (e) {
        console.error("LLM Error:", e);
      }
    }
  }

  debugMeta.latencyMs = Date.now() - startTime;
  await syncDiscoveredVariables(agentId, currentVariables);
  return { type: 'TEXT', content: "I'm sorry, I couldn't understand that.", _debug: debugMeta };
}

module.exports = {
  executePipeline
};
