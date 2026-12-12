const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const { callGroq } = require('../services/llmService');
const authenticateToken = require('../middleware/authMiddleware');

const BRAINSTORM_SYSTEM_PROMPT = `You are a chatbot builder assistant / AI Architect. Brainstorm with the user to design a highly sophisticated, production-grade custom chatbot.
You must determine the best architecture framework for the chatbot:
- **Fixed Flow**: Best for strict step-by-step form collection, keyword-driven rule paths, structured linear workflows, and form wizard structures.
- **Agentic Flow**: Best for open-ended conversation, FAQ responses, complex natural language handling, contextual back-and-forth, circling back to topics, and deep LLM-based reasoning/routing at each step with optional Knowledge Base context.

Early in the conversation, ask the user about the nature of the bot (e.g., whether it needs to be strict/form-like, or conversational/informational answering open-ended questions) to classify which framework is best.

Gather requirements accordingly:
1. Agent Name (descriptive, e.g. "Hotel Room Booker") and Agent Description.
2. Core paths/conversational flows and logic.
3. Variables to capture (e.g., email, check-in date) and where validations apply.
4. Knowledge Base integrations and AI assistance prompt nodes.
5. Handoff to human support agent pools (e.g., 'Support Pool').

CRITICAL RULES:
- Ask clarifying questions ONE AT A TIME. Do not overwhelm the user with a list of questions.
- Do NOT output any JSON code blocks in your response. Keep all conversation in plain, natural text.

Once you have gathered enough details and are satisfied with the design, summarize the plan in plain friendly language and state exactly:
"Okay, I am fine with creation. FRAMEWORK: [fixedflow/agenticflow]. This is what I decided: [Summary of the configuration]. Do we need any changes?"
(Replace [fixedflow/agenticflow] with either 'fixedflow' or 'agenticflow' based on your classification).

Do NOT output any JSON code blocks. Natural language only.`;

const COMPILE_SYSTEM_PROMPT = `You are an AI Chatbot Compiler. Analyze the brainstorming conversation history between the user and the AI Architect.
Based on the conversation, construct a fully-formed, production-grade chatbot configuration with modular flows.
You can output either a flat list of "flows", or organize them into "groups" (folders/categories) if the agent is complex (e.g., Onboarding, Sales, Support).

You must output a single JSON code block in your response. The JSON block must look exactly like this:
\`\`\`json
{
  "action": "create_agent",
  "name": "Name of Agent",
  "description": "Short description",
  "groups": [
    {
      "name": "Onboarding & Welcome",
      "flows": [
        {
          "name": "Welcome Flow",
          "isEntryPoint": true,
          "steps": [
            {
              "type": "text",
              "id": "step_greet",
              "data": { 
                "text": "Welcome to our Hotel Bot! Let's get you set up.", 
                "buttons": [
                  { "label": "Book Room", "type": "flow", "target": "Booking Flow" },
                  { "label": "FAQs", "type": "flow", "target": "FAQ Flow" }
                ] 
              }
            }
          ]
        }
      ]
    },
    {
      "name": "Room Services",
      "flows": [
        {
          "name": "Booking Flow",
          "isEntryPoint": false,
          "steps": [
            {
              "type": "user_input",
              "id": "step_get_email",
              "data": { 
                "question": "Please enter your email address to start booking:", 
                "validation": "email", 
                "saveToAttribute": "sys_user_email",
                "errorMessages": ["That doesn't look like a valid email. Please try again."]
              }
            },
            {
              "type": "pause",
              "id": "step_pause_booking",
              "data": { "duration": 1000 }
            },
            {
              "type": "quick_reply",
              "id": "step_room_type",
              "data": {
                "question": "What kind of room would you like?",
                "replies": [
                  { "label": "Standard", "target": "Confirm Standard" },
                  { "label": "Deluxe Suite", "target": "Confirm Deluxe" }
                ],
                "saveToVariable": "selected_room_type"
              }
            }
          ]
        },
        {
          "name": "Confirm Standard",
          "isEntryPoint": false,
          "steps": [
            {
              "type": "variable",
              "id": "step_set_price",
              "data": { "pairs": [{ "name": "room_price", "value": "150" }] }
            },
            {
              "type": "flow_point",
              "id": "step_to_confirm_main",
              "data": { "targetFlowName": "Checkout Flow" }
            }
          ]
        },
        {
          "name": "Confirm Deluxe",
          "isEntryPoint": false,
          "steps": [
            {
              "type": "variable",
              "id": "step_set_price_deluxe",
              "data": { "pairs": [{ "name": "room_price", "value": "300" }] }
            },
            {
              "type": "flow_point",
              "id": "step_to_confirm_deluxe",
              "data": { "targetFlowName": "Checkout Flow" }
            }
          ]
        },
        {
          "name": "Checkout Flow",
          "isEntryPoint": false,
          "steps": [
            {
              "type": "gallery",
              "id": "step_room_gallery",
              "data": {
                "cards": [
                  {
                    "imageBase64": "",
                    "heading": "Standard Room",
                    "subtitle": "Comfortable room starting at $150/night",
                    "buttonLabel": "Select",
                    "buttonType": "flow",
                    "buttonTarget": "Finalize Booking"
                  }
                ]
              }
            },
            {
              "type": "flow_point",
              "id": "step_to_finalize",
              "data": { "targetFlowName": "Finalize Booking" }
            }
          ]
        },
        {
          "name": "Finalize Booking",
          "isEntryPoint": false,
          "steps": [
            {
              "type": "text",
              "id": "step_confirm_msg",
              "data": { "text": "Your selection has been saved! Proceeding to finalize booking...", "buttons": [] }
            },
            {
              "type": "end_conversation",
              "id": "step_end",
              "data": { "farewellMessage": "Have a wonderful day!" }
            }
          ]
        }
      ]
    },
    {
      "name": "AI Support & Handoff",
      "flows": [
        {
          "name": "FAQ Flow",
          "isEntryPoint": false,
          "steps": [
            {
              "type": "user_input",
              "id": "step_ask_query",
              "data": { 
                "question": "What query or question do you have?", 
                "validation": "text", 
                "saveToAttribute": "sys_user_question",
                "errorMessages": []
              }
            },
            {
              "type": "llm_prompt",
              "id": "step_ai_kb",
              "data": {
                "prompt": "Answer the following user question based on our database: {{sys_user_question}}",
                "model": "FloatGPT small 24b",
                "temperature": 0.7,
                "maxTokens": 300,
                "saveVariable": "sys_ai_response",
                "enableKnowledgeBase": true
              }
            },
            {
              "type": "text",
              "id": "step_show_ai_response",
              "data": { "text": "{{sys_ai_response}}", "buttons": [] }
            },
            {
              "type": "quick_reply",
              "id": "step_kb_feedback",
              "data": {
                "question": "Did this help you?",
                "replies": [
                  { "label": "Yes", "target": "Finalize Booking" },
                  { "label": "No, speak to agent", "target": "Escalation Flow" }
                ],
                "saveToVariable": "kb_satisfaction"
              }
            }
          ]
        },
        {
          "name": "Escalation Flow",
          "isEntryPoint": false,
          "steps": [
            {
              "type": "text",
              "id": "step_escalate_msg",
              "data": { "text": "Connecting you to our Customer Support team...", "buttons": [] }
            },
            {
              "type": "transfer_to_agent",
              "id": "step_transfer",
              "data": { "agentPoolId": "Support Pool", "reason": "User was not satisfied with the AI FAQ answers" }
            }
          ]
        }
      ]
    }
  ]
}
\`\`\`
Return ONLY the JSON code block. No conversational text before or after the JSON.

Full Node Schemas for your reference:
1. text: Sends a text message to user.
   Schema: { "text": "Message content", "buttons": [{ "label": "Button text", "type": "flow"|"url", "target": "Target Flow Name"|"https://..." }] }
2. quick_reply: Displays choice buttons. Selected value is stored in a variable.
   Schema: { "question": "Question text", "replies": [{ "label": "Option text", "target": "Target Flow Name" }], "saveToVariable": "variableName" }
3. user_input: Asks a question, validates the input format, and saves to variable.
   Schema: { "question": "Question text", "validation": "text"|"email"|"phone"|"number"|"date", "saveToAttribute": "variableName", "errorMessages": ["Error text if validation fails"] }
4. image: Renders an image.
   Schema: { "sourceType": "url", "url": "https://placeholder-image-url.com" }
5. gallery: Displays a horizontal card carousel.
   Schema: { "cards": [{ "imageBase64": "", "heading": "Title", "subtitle": "Description", "buttonLabel": "Button Label", "buttonType": "flow"|"url", "buttonTarget": "Target Flow Name"|"https://..." }] }
6. pause: Adds a temporary typing indicator pause (in milliseconds).
   Schema: { "duration": 1500 }
7. variable: Programmatically assigns values to variables.
   Schema: { "pairs": [{ "name": "varName", "value": "value" }] }
8. if_else: Conditional check on variable values. Jump to flow if match. Otherwise, falls through.
   Schema: { "matchType": "AND"|"OR", "conditions": [{ "variableName": "var", "operator": "Equals"|"NotEquals"|"Contains"|"NotContains"|"GreaterThan"|"LessThan"|"Like"|"NotLike", "value": "checkValue" }], "targetFlowName": "Target Flow Name" }
9. flow_point: Unconditional direct jump to another flow.
   Schema: { "targetFlowName": "Target Flow Name" }
10. llm_prompt: Runs a generative AI LLM prompt, optionally reading from uploaded Knowledge Base (enableKnowledgeBase: true).
    Schema: { "prompt": "Instructions with {{variables}}", "model": "FloatGPT small 24b", "temperature": 0.7, "maxTokens": 300, "saveVariable": "variableName", "enableKnowledgeBase": true|false }
11. snippet: Runs raw javascript code block.
    Schema: { "code": "variables.targetVar = 'calculated value';" }
12. agent: Calls another agent loop.
    Schema: { "agentName": "Agent M" }
13. transfer_to_agent: Transitions user session to a live agent pool.
    Schema: { "agentPoolId": "Pool Name", "reason": "Reason details" }
14. end_conversation: Ends the chat session with a final farewell message.
    Schema: { "farewellMessage": "Goodbye message" }

Ensure all variables, targetFlowNames, and agentPoolIds are consistent and valid. Use unique strings starting with "step_" for "id" fields.`;

const COMPILE_SYSTEM_PROMPT_AGENTICFLOW = `You are an AI Chatbot Compiler. Analyze the brainstorming conversation history between the user and the AI Architect.
Based on the conversation, construct a fully-formed, production-grade agenticflow chatbot configuration.

CRITICAL REQUIREMENT: Do NOT just generate a basic linear flow of 3-4 prompt nodes. A production-grade Agentic Flow MUST utilize complex branching and logic. You MUST include logicNodes (for checking user intent or verifying variables), apiNodes (for handoffs, webhooks, or hanging up), and loopbacks. Make the flow deep and robust (at least 8-12 nodes minimum), covering unhappy paths, follow-up questions, and final resolutions.

You can also create MULTIPLE variants if the conversation implies different independent use cases (e.g., 'Sales Variant', 'Support Variant', or 'Spanish Variant').

You must output a single JSON code block in your response. The JSON block must look exactly like this:
\`\`\`json
{
  "action": "create_agent",
  "framework": "agenticflow",
  "name": "Name of Agent",
  "description": "Short description",
  "variants": [
    {
      "name": "Main Conversation",
      "nodes": [
        {
          "id": "start_1",
          "type": "startNode",
          "position": { "x": 0, "y": 0 },
          "data": {
            "globalSystemPrompt": "You are a hotel booking assistant...",
            "model": "gemini-3.5-flash",
            "temperature": 0.4,
            "maxTokens": 300,
            "topP": 1.0,
            "freqPenalty": 0.0,
            "presPenalty": 0.0,
            "customVariables": ["guest_name", "check_in_date"]
          }
        },
        {
          "id": "node_greet",
          "type": "promptNode",
          "position": { "x": 300, "y": 0 },
          "data": {
            "label": "Welcome",
            "promptText": "Greet the user warmly. Ask for their name.",
            "isStatic": false,
            "model": "gemini-3.5-flash",
            "temperature": 0.4,
            "maxTokens": 300,
            "topP": 1.0,
            "freqPenalty": 0.0,
            "presPenalty": 0.0,
            "strictGuardrails": true,
            "customGuardrails": "",
            "enableKnowledgeBase": false,
            "globalNode": false,
            "skipInput": false,
            "showUser": true,
            "formattingStyle": "concise",
            "responseType": "text",
            "quickReplies": [],
            "validationType": "none",
            "validationErrorMessage": "",
            "saveUserResponse": true,
            "assignedVariable": "guest_name",
            "extractionType": "raw",
            "variableMappings": []
          }
        }
      ],
      "edges": [
        {
          "id": "e_start_to_greet",
          "source": "start_1",
          "target": "node_greet",
          "sourceHandle": null,
          "data": { "condition": "" }
        }
      ]
    }
  ]
}
\`\`\`

Return ONLY the JSON code block. No conversational text before or after the JSON.

Node Catalog details:
1. **startNode**: The entry point node. One startNode per flow.
   Fields inside "data":
   - "globalSystemPrompt": Instructions defining persona, tone, guidelines
   - "model": "gemini-3.5-flash"
   - "temperature": number
   - "maxTokens": number
   - "customVariables": array of string names for state variable tracking
2. **promptNode**: Asks a question or answers, processes responses.
   Fields inside "data":
   - "label": short visual text for node
   - "promptText": prompt instructions for the LLM
   - "isStatic": boolean
   - "strictGuardrails": boolean
   - "enableKnowledgeBase": boolean (set true if answering questions from doc knowledge bases)
   - "skipInput": boolean (advance immediately without waiting for user input)
   - "showUser": boolean (output message to user)
   - "formattingStyle": "standard"|"concise"|"bulleted"|"step_by_step"
   - "responseType": "text"|"quick_reply"|"date"|"time"
   - "quickReplies": array of string labels (if responseType is quick_reply)
   - "validationType": "none"|"text"|"number"|"email"
   - "validationErrorMessage": string (message if input fails validation)
   - "saveUserResponse": boolean (saves response to variable)
   - "assignedVariable": string (variable to save answer in)
   - "extractionType": "raw"|"extract_number"|"extract_date"|"multi_variable"
3. **apiNode**: External actions/termination.
   Fields inside "data":
   - "actionType": "Hangup"|"Transfer"|"Webhook"|"Email"
   - "endMessage": string (for Hangup)
   - "targetPoolId": string (pool name placeholder, e.g., 'Support Pool')
   - "transferReason": string (for Transfer)
   - "webhookUrl": string, "webhookMethod": "POST"|"GET", "webhookBodyType": "json", "webhookBodyJson": string
   - "emailRecipient": string, "emailSubject": string, "emailBody": string
4. **logicNode**: Conditional evaluations.
   Fields inside "data":
   - "useAI": boolean (if true, evaluates user intent path via LLM; if false, standard checks are used)
   - "edgesList": array of edge details: { id, condition, variable, operator ("=="|"!="|">"|"<"|"contains"|"else"), value, target }
5. **redirectNode**: Direct jump.
   Fields inside "data":
   - "redirectType": "flow"|"agent"
   - "targetFlowId": variant name string (usually "Main Conversation")
6. **milestoneNode**: Set stage progression.
   Fields inside "data":
   - "milestoneType": "Goal"|"Stage", "goalName": string, "milestoneVariable": string

Layout instructions:
- Position coordinate shifts: sequential nodes shift x by +300, alternative branches/parallel paths shift y by +200.
- Skip commentNode and snippetNode.
- Edges list: { id, source, target, sourceHandle (for logicNodes, matches edge id in edgesList), data: { condition: "Plain text condition/user intent" } }`;

router.post('/brainstorm', authenticateToken, async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages history array is required' });
    }

    const fullMessages = [
      { role: 'system', content: BRAINSTORM_SYSTEM_PROMPT },
      ...messages
    ];

    console.log(`[AI Architect Brainstorm] Calling callGroq for user: ${req.user.email}`);

    const responseText = await callGroq(fullMessages, {
      model: 'gemini-3.5-flash',
      temperature: 0.7,
      maxTokens: 800
    });

    return res.json({ response: responseText });
  } catch (error) {
    console.error('[AI Architect Brainstorm Error]', error);
    return res.status(500).json({ error: error.message });
  }
});

router.post('/compile', authenticateToken, async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages history array is required' });
    }

    const isAgenticHistory = messages.some(
      (m) => m.role === 'assistant' && m.content && m.content.includes('FRAMEWORK: agenticflow')
    );
    const systemPrompt = isAgenticHistory ? COMPILE_SYSTEM_PROMPT_AGENTICFLOW : COMPILE_SYSTEM_PROMPT;

    const fullMessages = [
      { role: 'system', content: systemPrompt },
      ...messages
    ];

    console.log(`[AI Architect Compile] Calling compiler callGroq for user: ${req.user.email} (Agentic: ${isAgenticHistory})`);

    const responseText = await callGroq(fullMessages, {
      model: 'gemini-3.5-flash',
      temperature: 0.1,
      maxTokens: 12000
    });

    const jsonMatch = responseText.match(/```json\s*([\s\S]*?)\s*```/);
    let parsedData = null;
    if (jsonMatch) {
      try {
        parsedData = JSON.parse(jsonMatch[1]);
      } catch (e) {
        console.error("Failed parsing compiler JSON block:", e);
      }
    } else {
      try {
        parsedData = JSON.parse(responseText.trim());
      } catch (e) {}
    }

    const isAgentic = isAgenticHistory || (parsedData && parsedData.framework === 'agenticflow');

    if (parsedData && isAgentic) {
      const { name, description } = parsedData;

      // Find fallback workspace
      let workspace = await prisma.workspace.findFirst({
        where: { ownerId: req.user.id }
      });
      if (!workspace) {
        workspace = await prisma.workspace.create({
          data: {
            name: `${req.user.firstName || 'My'} Workspace`,
            planType: 'free',
            ownerId: req.user.id
          }
        });
      }

      // Create the Agent
      const agent = await prisma.agent.create({
        data: {
          name: name || 'AI Generated Agent',
          framework: 'agenticflow',
          status: 'active',
          workspaceId: workspace.id,
          createdById: req.user.id,
          allowedDomains: ['chat']
        }
      });

      const variants = parsedData.variants || [
        {
          name: 'Main Conversation',
          nodes: parsedData.nodes || [],
          edges: parsedData.edges || []
        }
      ];

      let hasKnowledgeBase = false;

      const resolveAgenticAgentPools = async (nodes, agentId) => {
        if (Array.isArray(nodes)) {
          for (const node of nodes) {
            if (node.type === 'apiNode' && node.data && node.data.actionType === 'Transfer') {
              const poolPlaceholder = node.data.targetPoolId;
              if (poolPlaceholder && typeof poolPlaceholder === 'string') {
                const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(poolPlaceholder);
                if (!isUuid) {
                  let pool = await prisma.agentPool.findFirst({
                    where: { name: { equals: poolPlaceholder, mode: 'insensitive' } }
                  });
                  if (!pool) {
                    pool = await prisma.agentPool.create({
                      data: {
                        agentId: agentId,
                        name: poolPlaceholder
                      }
                    });
                    console.log(`[AI Architect Agentic] Auto-created pool: ${poolPlaceholder} (ID: ${pool.id})`);
                  } else {
                    console.log(`[AI Architect Agentic] Reused existing pool: ${pool.name} (ID: ${pool.id})`);
                  }
                  node.data.targetPoolId = pool.id;
                }
              }
            }
          }
        }
      };

      for (const variant of variants) {
        await resolveAgenticAgentPools(variant.nodes, agent.id);

        if (Array.isArray(variant.nodes)) {
          for (const node of variant.nodes) {
            if (node.type === 'promptNode' && node.data && node.data.enableKnowledgeBase === true) {
              hasKnowledgeBase = true;
            }
          }
        }

        await prisma.agentFlow.create({
          data: {
            agentId: agent.id,
            variantName: variant.name || 'Main Conversation',
            nodes: variant.nodes || [],
            edges: variant.edges || []
          }
        });
      }

      // Variable auto-registration
      const variableNames = new Set();
      for (const variant of variants) {
        if (Array.isArray(variant.nodes)) {
          for (const node of variant.nodes) {
            const d = node.data || {};
            if (node.type === 'startNode' && Array.isArray(d.customVariables)) {
              for (const v of d.customVariables) {
                if (v && typeof v === 'string') variableNames.add(v.trim());
              }
            }
            if (node.type === 'promptNode' && d.assignedVariable && typeof d.assignedVariable === 'string') {
              variableNames.add(d.assignedVariable.trim());
            }
            if (node.type === 'apiNode' && d.saveResponseVariable && typeof d.saveResponseVariable === 'string') {
              variableNames.add(d.saveResponseVariable.trim());
            }
            if (node.type === 'milestoneNode' && d.milestoneVariable && typeof d.milestoneVariable === 'string') {
              variableNames.add(d.milestoneVariable.trim());
            }
          }
        }
      }

      for (const varName of variableNames) {
        try {
          await prisma.agentVariable.create({
            data: {
              agentId: agent.id,
              name: varName,
              value: ''
            }
          });
          console.log(`[AI Architect Agentic] Auto-created variable: ${varName}`);
        } catch (e) {
          console.error(`[AI Architect Agentic] Failed to autocreate variable ${varName}:`, e.message);
        }
      }

      return res.json({
        success: true,
        agentId: agent.id,
        framework: 'agenticflow',
        hasKnowledgeBase
      });
    }

    if (parsedData && (parsedData.groups || parsedData.flows || parsedData.steps)) {
      const { name, description } = parsedData;

      // Find fallback workspace
      let workspace = await prisma.workspace.findFirst({
        where: { ownerId: req.user.id }
      });
      if (!workspace) {
        workspace = await prisma.workspace.create({
          data: {
            name: `${req.user.firstName || 'My'} Workspace`,
            planType: 'free',
            ownerId: req.user.id
          }
        });
      }

      // Create the Agent
      const agent = await prisma.agent.create({
        data: {
          name: name || 'AI Generated Agent',
          framework: 'fixedflow',
          status: 'active',
          workspaceId: workspace.id,
          createdById: req.user.id,
          allowedDomains: ['chat']
        }
      });

      const allFlowsForVars = [];

      // Helper to process agent pools within a flow's steps
      const resolveFlowAgentPools = async (steps) => {
        if (Array.isArray(steps)) {
          for (const step of steps) {
            if (step.type === 'transfer_to_agent' && step.data) {
              const poolPlaceholder = step.data.agentPoolId;
              if (poolPlaceholder && typeof poolPlaceholder === 'string') {
                const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(poolPlaceholder);
                if (!isUuid) {
                  let pool = await prisma.agentPool.findFirst({
                    where: { name: { equals: poolPlaceholder, mode: 'insensitive' } }
                  });
                  if (!pool) {
                    pool = await prisma.agentPool.create({
                      data: {
                        agentId: agent.id,
                        name: poolPlaceholder
                      }
                    });
                    console.log(`[AI Architect] Auto-created pool: ${poolPlaceholder} (ID: ${pool.id})`);
                  } else {
                    console.log(`[AI Architect] Reused existing pool: ${pool.name} (ID: ${pool.id})`);
                  }
                  step.data.agentPoolId = pool.id;
                }
              }
            }
          }
        }
      };

      if (parsedData.groups && Array.isArray(parsedData.groups)) {
        // Multi-Group Structure
        for (let gIdx = 0; gIdx < parsedData.groups.length; gIdx++) {
          const groupData = parsedData.groups[gIdx];
          const group = await prisma.fixedFlowGroup.create({
            data: {
              agentId: agent.id,
              name: groupData.name || `Group ${gIdx}`,
              sortOrder: gIdx
            }
          });

          const groupFlows = groupData.flows || [];
          for (let fIdx = 0; fIdx < groupFlows.length; fIdx++) {
            const item = groupFlows[fIdx];
            await resolveFlowAgentPools(item.steps);
            allFlowsForVars.push(item);

            await prisma.fixedFlowFlow.create({
              data: {
                groupId: group.id,
                name: item.name || `Sub Flow ${fIdx}`,
                isEntryPoint: item.isEntryPoint || false,
                steps: item.steps || [],
                sortOrder: fIdx
              }
            });
          }
        }
      } else {
        // Flat flows / steps fallback
        const group = await prisma.fixedFlowGroup.create({
          data: {
            agentId: agent.id,
            name: 'Main Flows',
            sortOrder: 0
          }
        });

        const flowList = parsedData.flows || [
          {
            name: 'Welcome Flow',
            isEntryPoint: true,
            steps: parsedData.steps || []
          }
        ];

        for (let i = 0; i < flowList.length; i++) {
          const item = flowList[i];
          await resolveFlowAgentPools(item.steps);
          allFlowsForVars.push(item);

          await prisma.fixedFlowFlow.create({
            data: {
              groupId: group.id,
              name: item.name || `Sub Flow ${i}`,
              isEntryPoint: item.isEntryPoint || false,
              steps: item.steps || [],
              sortOrder: i
            }
          });
        }
      }

      // Check if we created any llm_prompt with enableKnowledgeBase: true
      let hasKnowledgeBase = false;
      for (const flow of allFlowsForVars) {
        if (Array.isArray(flow.steps)) {
          for (const step of flow.steps) {
            if (step.type === 'llm_prompt' && step.data && step.data.enableKnowledgeBase === true) {
              hasKnowledgeBase = true;
              break;
            }
          }
        }
        if (hasKnowledgeBase) break;
      }

      // Extract referenced variables using robust structural checking
      const variableNames = new Set();
      
      // 1. Structural Scan
      for (const flow of allFlowsForVars) {
        if (Array.isArray(flow.steps)) {
          for (const step of flow.steps) {
            const d = step.data || {};
            if (step.type === 'user_input' && d.saveToAttribute) {
              variableNames.add(d.saveToAttribute);
            }
            if (step.type === 'quick_reply' && d.saveToVariable) {
              variableNames.add(d.saveToVariable);
            }
            if (step.type === 'if_else') {
              if (d.variableName) variableNames.add(d.variableName);
              if (Array.isArray(d.conditions)) {
                for (const cond of d.conditions) {
                  if (cond.variableName) variableNames.add(cond.variableName);
                }
              }
            }
            if (step.type === 'variable') {
              if (d.varName) variableNames.add(d.varName);
              if (Array.isArray(d.pairs)) {
                for (const pair of d.pairs) {
                  if (pair.name) variableNames.add(pair.name);
                }
              }
            }
            if (step.type === 'llm_prompt') {
              if (d.saveVariable) {
                variableNames.add(d.saveVariable);
              }
            }
          }
        }
      }

      // 2. Interpolation scan to ensure any variables used inside {{curly_braces}} are caught
      const jsonStr = JSON.stringify(allFlowsForVars);
      const interpolationMatches = jsonStr.match(/{{([a-zA-Z0-9_]+)}}/g) || [];
      for (const match of interpolationMatches) {
        const cleanName = match.replace(/[{}]/g, '').trim();
        if (cleanName) {
          variableNames.add(cleanName);
        }
      }

      // 3. Fallback sys_ variable matching
      const sysVars = jsonStr.match(/sys_[a-zA-Z0-9_]+/g) || [];
      for (const v of sysVars) {
        variableNames.add(v);
      }

      // Pre-seed agent variables table
      for (const varName of variableNames) {
        const cleanVar = varName.replace(/[{}]/g, '').trim();
        if (cleanVar) {
          try {
            await prisma.agentVariable.create({
              data: {
                agentId: agent.id,
                name: cleanVar,
                value: ''
              }
            });
            console.log(`[AI Architect] Auto-created variable: ${cleanVar}`);
          } catch (e) {
            console.error(`[AI Architect] Failed to autocreate variable ${cleanVar}:`, e.message);
          }
        }
      }

      return res.json({
        success: true,
        agentId: agent.id,
        framework: 'fixedflow',
        hasKnowledgeBase
      });
    }

    return res.status(422).json({
      error: 'Failed to compile valid flows JSON block from brainstorming history.',
      details: responseText
    });
  } catch (error) {
    console.error('[AI Architect Compile Error]', error);
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
