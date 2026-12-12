/**
 * SOLID Design Principle - Single Responsibility & Open-Closed Principle
 * This file serves as the centralized repository for all documentation data (schemas, use-cases, and examples).
 * Modifying documentation content in the future requires editing only this data file without breaking the UI shell logic.
 */

export const DOCS_SECTIONS = [
  {
    id: 'intro',
    title: 'Getting Started',
    description: 'Learn the core concepts of Voxora Conversational Flows, from traditional state-based Fixed Flows to autonomous, goal-driven Agentic Flows.',
    items: [
      {
        id: 'overview',
        title: 'Platform Architecture Overview',
        images: [],
        content: `Voxora empowers developers to build dynamic conversational experiences utilizing two distinct execution layers:

1. Fixed Flow: A deterministic, rule-based state machine. This is ideal for structured workflows like authentication, intake forms, and transactional checkouts where steps must execute in an exact, predictable order.

2. Agentic Flow: An autonomous, graph-based engine utilizing React Flow. This is perfect for flexible, dynamic workflows where LLMs determine the optimal route to resolve user queries based on available nodes, skills, and tools.

Both paradigms can work in tandem: a Fixed Flow node can invoke an Agentic sub-system, or an Agentic Flow can redirect execution to a standard Fixed Flow workspace.`,
        useCase: 'Choosing the right engine based on predictability vs. flexibility requirements.',
        example: `Predictable Checkout/Booking -> Use Fixed Flow
Dynamic Customer Support / Recommendation -> Use Agentic Flow`
      }
    ]
  },
  {
    id: 'agentmatrix',
    title: 'AI Agent Matrix',
    description: 'Create and orchestrate conversational AI agents. Choose scratch builds or use the interactive AI Architect.',
    images: [
      '/images/docs/matrix_default.png'
    ],
    items: [
      {
        id: 'matrix-create',
        title: 'Creating AI Agents',
        description: 'Initialize agents step-by-step with names, custom descriptions, and flow architectures.',
        images: [
          '/images/docs/matrix_create_step1.png',
          '/images/docs/matrix_create_step2_agentic.png',
          '/images/docs/matrix_create_step2_fixed.png'
        ],
        sections: [
          {
            title: 'Step 1: Define Name & Use Case',
            content: 'Click "+ AI Agent" in the Agent Matrix dashboard. Choose a name, select a use case (or select Custom / Create Your Own), and add a descriptive overview detailing what the agent does.',
            image: '/images/docs/matrix_create_step1.png'
          },
          {
            title: 'Step 2: Choose Channels & Flow Architecture',
            content: 'Configure target deployment channels (Chat AI Agent, Voice AI Agent) and select the underlying flow architecture: 1) Agentic Flow (LLM-powered state machine), or 2) Fixed Flow (deterministic sequences). Click "Create Agent" to initialize.',
            image: '/images/docs/matrix_create_step2_agentic.png'
          }
        ]
      },
      {
        id: 'matrix-ai-architect',
        title: 'Generate with AI (AI Architect)',
        description: 'Converse in natural language with the AI Architect to brainstorm and compile modular flows automatically.',
        images: [
          '/images/docs/matrix_generate_ai.png'
        ],
        sections: [
          {
            title: 'Interactive Brainstorming',
            content: 'Switch to the "Generate with AI" tab in the creation dialog. State what kind of agent you want to build (e.g. support, lead-gen). The AI Architect will ask clarifying questions step-by-step to gather requirements and compile the system layout.',
            image: '/images/docs/matrix_generate_ai.png'
          }
        ]
      }
    ]
  },
  {
    id: 'fixedflow',
    title: 'Fixed Flow Nodes',
    description: 'Detailed specifications and user guides for all 12 rule-based node types in the Fixed Flow engine.',
    items: [
      {
        id: 'fixed-text',
        title: 'Text Node',
        description: 'Sends standard formatted messages to the user with optional interactive action buttons.',
        images: [
          '/images/docs/text_node.png',
          '/images/docs/text_node_buttons.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The Text Node is the core building block of any flow. It allows the chatbot to send text-based responses to the user. You can write your response in plain text or format it with standard Markdown (such as bold, italics, bullet lists, or hyperlinks). Additionally, you can attach interactive buttons to the bottom of the text message to guide the user to their next steps.'
          },
          {
            title: 'Button Action Options',
            bullets: [
              '**Flow**: Directs the user to a specific conversational flow. When clicked, it acts as a transition trigger, routing the user to the starting point of the chosen flow.',
              '**URL**: Redirects the user to an external website. You can paste any valid link (e.g., https://website.com), which will open in a new tab when clicked.'
            ]
          }
        ],
        useCase: 'Welcome banners, greeting messages, static announcements, and informational paragraphs.',
        example: `{
  "type": "text",
  "data": {
    "text": "Welcome to Voxora support! How can I assist you today?",
    "buttons": [
      { "label": "View Orders", "type": "flow", "target": "order_lookup_flow" },
      { "label": "Visit Website", "type": "url", "target": "https://www.voxora.com" }
    ]
  }
}`
      },
      {
        id: 'fixed-quick-reply',
        title: 'Quick Reply Node',
        description: 'Presents predefined button options to the user and saves their immediate selection to a context variable.',
        images: [
          '/images/docs/quickreply_node.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The Quick Reply Node displays multiple-choice options to the user in the form of interactive buttons. This guides the user through the conversation by giving them quick paths instead of typing. Unlike text buttons, quick replies are temporary; as soon as a user clicks one, the selected option is sent as a message, the other button options disappear, and the flow immediately transitions to the target node or flow.'
          },
          {
            title: 'Key Configurations',
            bullets: [
              '**Question Prompt**: The main text or question displayed above the quick reply buttons (e.g., "How would you like to proceed?").',
              '**Predefined Replies**: The buttons presented to the user. Each button is configured with a label (e.g., "Billing") and a target flow to trigger when clicked.',
              '**Save to Variable**: Automatically records the text label of the selected button into a custom variable (e.g., selected_service). This is highly useful for conditional logic checks later in the workflow.'
            ]
          }
        ],
        useCase: 'Binary decisions, multi-choice categorization, language selection screens.',
        example: `{
  "type": "quick_reply",
  "data": {
    "question": "Which service option best describes your request?",
    "replies": [
      { "label": "Billing Support", "targetFlowName": "billing_flow" },
      { "label": "Technical Setup", "targetFlowName": "tech_setup_flow" }
    ],
    "saveToVariable": "user_service_path"
  }
}`
      },
      {
        id: 'fixed-user-input',
        title: 'User Input Node',
        description: 'Captures open-ended text input, validates it against pattern rules, and stores it in context.',
        images: [
          '/images/docs/user_input_node.png',
          '/images/docs/user_input_validator.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The User Input Node pauses the chatbot execution and waits for the user to type a free-form text response. It is used to collect details like names, email addresses, phone numbers, dates, or custom IDs. Once the user types their input, the bot runs validation checks in real time. If the input passes the validation rule, it is saved to a custom variable and the flow continues. If it fails, the bot prompts the user with preconfigured fallback error messages.'
          },
          {
            title: 'Validation Types',
            bullets: [
              '**Text**: Accepts any generic open-ended text input without validation limits (e.g., capturing feedback or names).',
              '**Email**: Enforces standard email address formats (e.g., name@domain.com) to ensure data accuracy.',
              '**Phone**: Validates standard phone numbers (digit length and formatting).',
              '**Number**: Ensures the user only enters numerical values (e.g., age, quantities, or amounts).',
              '**Date**: Enforces standard date formats (like YYYY-MM-DD) and automatically triggers interactive date-picker options on the client widget.',
              '**Datetime**: Validates combined date and time fields (e.g., for booking appointments).',
              '**Credit Card**: Enforces credit card number patterns, ensuring they conform to standard card length checks.',
              '**URL**: Validates standard website links (e.g., starting with http:// or https://).',
              '**Custom Regex**: Allows advanced users to write custom Regular Expressions (Regex) to validate unique formats like employee IDs, coupon codes, or reservation numbers.'
            ]
          },
          {
            title: 'Error Fallbacks',
            content: 'You can configure a list of error messages. If the user input fails validation, the bot will display the first error message. If they fail again, it will display the next error message, preventing the user from getting stuck while keeping the database clean.'
          },
          {
            title: 'AI Execution Pipeline Integration',
            content: 'When the "Use AI Execution Pipeline" checkbox is enabled, the user\'s response is intercepted and processed by the AI system rather than just stored. It executes: 1) Intent Classification & Slot Extraction to check if the user is trying to switch flows, trigger actions, or fill parameters, 2) Cognitive Search to retrieve relevant context from Qdrant knowledge base, and 3) Custom LLM Prompts to generate a dynamic response.'
          }
        ],
        useCase: 'Collecting registration data, verifying email syntax, capturing phone numbers during session intake, or semantic query routing.',
        example: `{
  "type": "user_input",
  "data": {
    "question": "Please provide your corporate email address or ask me any question:",
    "validation": "email",
    "useAIPipeline": true,
    "intentGroupId": "group-uuid-123",
    "saveToAttribute": "session_user_email",
    "errorMessages": [
      "That does not look like a valid email. Please try again.",
      "Still invalid. Format: name@domain.com."
    ]
  }
}`
      },
      {
        id: 'fixed-if-else',
        title: 'If Else Branching Node',
        description: 'Evaluates context parameters and redirects execution flows dynamically based on logical expressions.',
        images: [
          '/images/docs/if_else.png',
          '/images/docs/ifelse_operator_type.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The If Else Branching Node is a background routing decision-maker. It does not send any visible messages to the user. Instead, it evaluates the values of your saved variables and redirects the user to different flows depending on whether the conditions are true or false. This is crucial for creating dynamic, personalized conversational paths (e.g., routing VIP customers to premium queues).'
          },
          {
            title: 'Logical Operators',
            bullets: [
              '**Equality Checks**: Check if variables equal (`==`) or do not equal (`!=`) a target value.',
              '**Comparison Checks**: Check if numerical variables are greater than (`>`), less than (`<`), or equal to (`>=`, `<=`) a threshold (e.g., order_total > 100).',
              '**State Verification**: Check if a variable is set (contains a value) or is not set (is empty).',
              '**Keyword Search (Like)**: Checks if a text variable contains a specific keyword or substring, allowing flexible text matching.'
            ]
          }
        ],
        useCase: 'Routing premium tier customers to priority channels, validating age restriction thresholds, checks on user parameters.',
        example: `{
  "type": "if_else",
  "data": {
    "variableName": "user_tier",
    "operator": "==",
    "value": "premium",
    "targetFlowName": "priority_support_flow"
  }
}`
      },
      {
        id: 'fixed-json-api',
        title: 'JSON API Node',
        description: 'Performs external REST HTTP calls to fetch data, trigger actions, or synchronize system states.',
        images: [
          '/images/docs/Json_api_node.png',
          '/images/docs/json_using_body_parameter.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The JSON API Node allows your bot to communicate with external servers, databases, or third-party web services (e.g., CRM, POS, or ERP systems) in real time. It performs a secure HTTP request in the background and can save the JSON response payload into a variable for display or logic.'
          },
          {
            title: 'Configuration Options',
            bullets: [
              '**HTTP Methods**: Supports standard verbs like GET (retrieve info), POST (send data/create resource), PUT (update), and DELETE.',
              '**Dynamic Request**: Inject live user variables into the request URL, headers, or body parameters using double curly braces (e.g., https://api.store.com/order/{{order_id}}).',
              '**Live vs. Mock Execution**: You can toggle the execution mode to "Mock" to simulate API responses with placeholder JSON templates during testing, or set it to "Live" for production integrations.'
            ]
          }
        ],
        useCase: 'Looking up order delivery status, posting customer reviews, fetching live weather information.',
        example: `{
  "type": "json_api",
  "data": {
    "url": "https://api.pos.com/orders/{{order_id}}",
    "method": "GET",
    "mode": "live",
    "saveVariable": "api_order_status"
  }
}`
      },
      {
        id: 'fixed-variable',
        title: 'Variable Node',
        description: 'Directly initializes or mutates one or more user workspace parameters.',
        images: [
          '/images/docs/variable_node.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The Variable Node is a background utility used to create, modify, or calculate session variables in the workspace behind the scenes. It does not output any text to the user. It is typically used to initialize status flags at the start of a session or update scores/counters as users progress through a workflow.'
          },
          {
            title: 'Common Uses',
            bullets: [
              '**Variable Creation**: Instantly create new variables dynamically (e.g., setting user_state to "authenticated").',
              '**State Mutation**: Overwrite or update existing variables based on chat events.',
              '**Calculations & Math**: Perform mathematical operations on numerical variables, such as incrementing counters (e.g., retry_count = {{retry_count}} + 1) to limit user attempts.'
            ]
          }
        ],
        useCase: 'Setting default settings, updating profile parameters, tracking temporary task completions.',
        example: `{
  "type": "variable",
  "data": {
    "pairs": [
      { "name": "user_status", "value": "active" },
      { "name": "retry_count", "value": "0" }
    ]
  }
}`
      },
      {
        id: 'fixed-snippet',
        title: 'Snippet Code Node',
        description: 'Runs custom JS/Python snippets to transform complex payload inputs.',
        images: [
          '/images/docs/snippet_node.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The Snippet Code Node allows developers to run custom JavaScript or Python scripts in a secure, sandboxed environment during a conversation. It is used to perform custom data processing, parse complex API responses, or execute advanced calculations that cannot be done with simple variable nodes.'
          },
          {
            title: 'Features',
            bullets: [
              '**Data Parsing**: Extrapolate fields from nested JSON API responses.',
              '**String Operations**: Perform advanced text formatting (e.g., capitalizing names or concatenating first and last names).',
              '**Calculations**: Run custom algorithms to compute tax, discounts, or dates dynamically.'
            ]
          }
        ],
        useCase: 'Parsing complex API responses, string concatenation, calculating custom metrics before dispatching messages.',
        example: `{
  "type": "snippet",
  "data": {
    "code": "variables.user_full_name = variables.first_name + ' ' + variables.last_name;"
  }
}`
      },
      {
        id: 'fixed-llm-prompt',
        title: 'LLM Prompt Node',
        description: 'Utilizes a large language model to complete, translate, or categorize customer inputs.',
        images: [
          '/images/docs/llm_prompt.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The LLM Prompt Node integrates Large Language Models (LLMs) into your structured flow. It takes a prompt containing custom instructions and session variables, sends it to the AI model, and saves the generated text response into a variable. This adds generative AI capabilities to your deterministic flows, allowing you to interpret unstructured user inputs.'
          },
          {
            title: 'Configuration Parameters',
            bullets: [
              '**System Instructions**: Define the role, guidelines, constraints, and instructions for the LLM model.',
              '**Model Selection**: Choose which model to use (e.g., FloatGPT, Llama, or custom API endpoints).',
              '**Temperature**: Controls the creativity of the model. Lower values (e.g., 0.1) ensure factual, precise, and consistent outputs, while higher values allow for creative phrasing.'
            ]
          }
        ],
        useCase: 'Summarizing long chats, detecting customer sentiments, generating dynamic responses based on data variables.',
        example: `{
  "type": "llm_prompt",
  "data": {
    "prompt": "Analyze the customer sentiment in: {{user_input}}. Respond only as: POSITIVE, NEGATIVE, or NEUTRAL.",
    "model": "FloatGPT small 24b",
    "temperature": 0.2,
    "saveVariable": "input_sentiment"
  }
}`
      },
      {
        id: 'fixed-agent',
        title: 'Agent M Node',
        description: 'Invokes external specialized sub-agents or micro-agents built into the workspace.',
        images: [
          '/images/docs/agent.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The Agent M Node allows you to delegate parts of the conversation to dedicated sub-agents or micro-agents built in your workspace. Control is temporarily handed over to the target sub-agent. Once that agent completes its specific task or collects the required inputs, it automatically returns control and output variables back to the main parent workflow.'
          },
          {
            title: 'Use Cases',
            bullets: [
              '**Specialized Domain Bots**: Handoff to an expert refund agent, booking assistant, or authentication verification bot.',
              '**Reusable Agent Modules**: Build modular, reusable micro-agents that perform specific tasks (like authentication or payment processing) and call them from any flow.'
            ]
          }
        ],
        useCase: 'Delegating complex domain tasks to specific micro-agents (e.g. Agent M refund specialist).',
        example: `{
  "type": "agent",
  "data": {
    "agentId": "agent_refund_expert_99",
    "saveVariable": "refund_outcome"
  }
}`
      },
      {
        id: 'fixed-transfer',
        title: 'Transfer to Agent Node',
        description: 'Hands off the session workspace from automated logic to human agents in specific queues/pools.',
        images: [
          '/images/docs/transfer_to_agent_node.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The Transfer to Agent Node immediately routes the active conversation from the automated chatbot to a live human support agent. Once triggered, the automated conversational flow is paused, and the user is placed in the designated support queue. A human agent can then take over the conversation from their dashboard.'
          },
          {
            title: 'Configurations',
            bullets: [
              '**Agent Pool / Queues**: Route the conversation to specific departments or teams (e.g., billing_support, tech_help).',
              '**Transfer Reason**: Pass context or summary metadata to the receiving human agent so they understand the customer\'s issue before typing.'
            ]
          }
        ],
        useCase: 'Escalating angry customers or complex billing concerns to human supervisors.',
        example: `{
  "type": "transfer_to_agent",
  "data": {
    "agentPoolId": "pool_billing_specialists",
    "reason": "Customer is requesting refund on active subscription"
  }
}`
      },
      {
        id: 'fixed-pause',
        title: 'Pause Node',
        description: 'Delays workflow execution by a configurable duration, providing a realistic writing indicator to the user.',
        images: [
          '/images/docs/pause.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The Pause Node introduces a configurable delay (in milliseconds) before the bot executes the next step in the flow. During this pause, a typing indicator (writing bubble) is shown to the user. This simulates a human typing pace, making the conversational experience feel more natural and giving the user time to read prior messages.'
          },
          {
            title: 'Tips',
            bullets: [
              '**Timing**: Configure pauses between 1000ms and 3000ms for realistic pacing.',
              '**Readability**: Add a pause before sending long texts or card carousels so they don\'t pop up instantly.'
            ]
          }
        ],
        useCase: 'Creating natural typing pauses before dispatching complex information cards.',
        example: `{
  "type": "pause",
  "data": {
    "duration": 1500
  }
}`
      },
      {
        id: 'fixed-end',
        title: 'End Conversation Node',
        description: 'Terminates the active conversation thread, closing active communication channels cleanly.',
        images: [
          '/images/docs/end_conversation_node.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'The End Conversation Node cleanly terminates the active chat session. It clears the conversational state, resets user session variables (preventing data leakage), and closes the chat channel. Any user messages sent after this node will trigger a brand new conversation session starting from the welcome message.'
          },
          {
            title: 'Best Practices',
            bullets: [
              '**Closing Message**: Always send a final Text Node saying goodbye or thank you right before calling the End Conversation Node.',
              '**Session Cleanup**: Ensures that subsequent chats from the same user start with fresh context variables.'
            ]
          }
        ],
        useCase: 'Finalizing tickets, goodbye messages, resetting live agent session assignments.',
        example: `{
  "type": "end_conversation",
  "data": {}
}`
      }
    ]
  },
  {
    id: 'agenticflow',
    title: 'Agentic Flow Canvas',
    description: 'Specifications for the React-Flow canvas builder, properties sidebar, and custom autonomous nodes.',
    images: [
      '/images/docs/agentic_main_page.png'
    ],
    items: [
      {
        id: 'agentic-start',
        title: 'Start Node',
        description: 'Defines the entry point of the Agentic flow pipeline. Configures global prompt patterns, guardrails, and base context.',
        images: [
          '/images/docs/agentic_start_node.png'
        ],
        fields: [
          { name: 'globalPrompt', type: 'String', description: 'Root system instruction appended to all canvas operations.' },
          { name: 'strictGuardrails', type: 'Boolean', description: 'If true, enforces strict checks on agent responses.' }
        ],
        useCase: 'Configuring general assistant traits, language barriers, or company guidelines.',
        example: `// Canvas properties configuration:
{
  "id": "start-1",
  "type": "startNode",
  "data": {
    "label": "Start Node",
    "globalPrompt": "You are a professional assistant for Voxora. Keep responses brief.",
    "strictGuardrails": true
  }
}`
      },
      {
        id: 'agentic-prompt',
        title: 'Prompt Node',
        description: 'An autonomous agentic step. It receives user inputs, evaluates context, and uses instructions to decide next steps or provide answers.',
        images: [
          '/images/docs/agentic_prompt_node.png'
        ],
        sections: [
          {
            title: '1. AI Core Framework & Inference Settings',
            content: 'Specify your underlying Model Provider (e.g., Groq Cloud Engine) and LLM Model (e.g., llama-3.3-70b-versatile). Use Temperature to control prompt reply creativity (lower values like 0.15 enforce factual precision), and Max Tokens to restrict length constraints.',
            image: '/images/docs/agentic_ai_framework.png'
          },
          {
            title: '2. Node Settings & Guardrails',
            content: 'Set basic options inside the properties panel. Enforce Strict Guardrails to check LLM outputs against instructions, configure Wait for User Reply settings, toggle Show Response to User, and specify Custom Guardrail Instructions to restrict responses.',
            image: '/images/docs/prompt_settings.png'
          },
          {
            title: '3. Prompt Directives & Response Widgets',
            content: 'Write system directives inside the Prompt box. Toggle Prompt/Static to deliver direct text outputs. Configure the Response Widget Type dropdown to present Free Text input, Quick Reply buttons, Date Pickers, or Time Pickers.',
            image: '/images/docs/agentic_prompt_directives.png'
          },
          {
            title: '4. Quick Replies & Response Widgets Options',
            content: 'Select "Quick Replies / Buttons" in the widget type dropdown to reveal button choices. You can dynamically define quick reply options that guide user interaction directly on client screens.',
            image: '/images/docs/prompt_response_types.png'
          },
          {
            title: '5. Input Validation Rules',
            content: 'Enforce specific validation rules on incoming client answers. Choose from Text Only, Number Only, Email Address formats, or None (Accept Any) to accept generic free text.',
            image: '/images/docs/prompt_input_validations.png'
          },
          {
            title: '6. Response Capture & Destination Variables',
            content: 'Toggle "Save User Response" to persist client replies in flow context. Select an existing Variable Destination key (e.g. name_answer) or register a custom parameter instantly to capture conversational answers.',
            image: '/images/docs/prompt_response_captuer.png'
          },
          {
            title: '7. Value Extraction Types',
            content: 'Configure Value Extraction Type rules to format incoming text. Extract only digits/numbers, extract dates, parse variables via JSON Map configurations, or save the complete Raw Message.',
            image: '/images/docs/value_extraction_type.png'
          },
          {
            title: '8. Transition Edges Routing',
            content: 'Configure conditional paths mapping execution routes to target node IDs. Define edge validation rules, write matching expressions, and declare fallback "Else" paths to manage next steps.',
            image: '/images/docs/prompt_edges.png'
          }
        ],
        fields: [
          { name: 'prompt', type: 'String', description: 'Instruction guiding this specific conversation step.' },
          { name: 'provider', type: 'String', description: 'Underlying API connection (groq, openai, bedrock, etc.).' },
          { name: 'model', type: 'String', description: 'Target Model name.' },
          { name: 'temperature', type: 'Number', description: 'Precision modifier.' }
        ],
        useCase: 'Collecting delivery details, answering product FAQs, negotiating pricing models dynamically.',
        example: `{
  "id": "node-prompt-2",
  "type": "promptNode",
  "data": {
    "label": "Process Return",
    "prompt": "Ask the user why they want to return the product. Check if it is damaged.",
    "model": "llama-3.3-70b-versatile",
    "temperature": 0.2
  }
}`
      },
      {
        id: 'agentic-logic',
        title: 'Condition / Logic Node',
        description: 'Evaluates parameters on the canvas and splits the route to different output handles based on variables or AI evaluation.',
        images: [
          '/images/docs/agentic_condition_node.png'
        ],
        sections: [
          {
            title: '1. Node Identity & Settings',
            content: 'Set a custom title for the condition node in the Node Identity panel to keep the flow chart organized.',
            image: '/images/docs/condition_node.png'
          },
          {
            title: '2. Basic Settings & Global Scope',
            content: 'Toggle options like Global Node Scope, Strict Guardrails checking, Wait for User Reply triggers, or Show Response to User.',
            image: '/images/docs/condition_nodeSettings.png'
          },
          {
            title: '3. AI Core Framework & Inference Settings',
            content: 'Select the Model Provider (e.g. Groq Cloud Engine) and LLM Model (e.g. llama-3.3-70b-versatile). Adjust Temperature and Max Tokens to control prompt parsing precision.',
            image: '/images/docs/agentic_ai_framework.png'
          },
          {
            title: '4. Prompt Directives & Instructions',
            content: 'Configure Prompt Directives to define system behavior, and choose response widget input types like Free Text or Quick Replies.',
            image: '/images/docs/agentic_prompt_directives.png'
          },
          {
            title: '5. Evaluate Using AI Logic',
            content: 'Toggle "Evaluate Using AI" to parse logic using LLM Intent Recognition instead of standard variable comparison values.',
            image: '/images/docs/condition_evaluate_ai.png'
          },
          {
            title: '6. Response Capture & Variables mapping',
            content: 'Toggle Save User Response and select a Variable Destination key (e.g. name_answer) to persist context parameters.',
            image: '/images/docs/prompt_response_captuer.png'
          },
          {
            title: '7. Transition Edges & Conditional Routing',
            content: 'Configure Transition Edges to compare variables, operators (e.g. equals, greater than), and values to route execution to specific Target Node IDs.',
            image: '/images/docs/condition_edges.png'
          }
        ],
        fields: [
          { name: 'conditions', type: 'Array', description: 'List of matching logic sets mapping target destination nodes.' }
        ],
        useCase: 'Branching customer requests based on regional locations or input values.',
        example: `// Routes to Handle "A" if status matches premium, else Handle "B"
{
  "id": "node-logic-1",
  "type": "logicNode",
  "data": {
    "conditions": [
      { "variable": "tier", "op": "==", "val": "premium", "targetHandle": "a" }
    ]
  }
}`
      },
      {
        id: 'agentic-milestone',
        title: 'Milestone Node',
        description: 'Marks specific workflow targets as completed. These are tracked in user logs for analytics.',
        images: [
          '/images/docs/agentic_milestone_node.png'
        ],
        sections: [
          {
            title: '1. Node Identity & Settings',
            content: 'Change the display title of the milestone node under the Node Identity panel to keep track of its specific location.',
            image: '/images/docs/milestone_node.png'
          },
          {
            title: '2. Milestone Target Definition',
            content: 'Set the Milestone Type (e.g. GOAL) and Name (e.g. User Email Captured) to track conversion completions inside session logs.',
            image: '/images/docs/milestone_goal.png'
          },
          {
            title: '3. Transition Edges Routing',
            content: 'Configure Edge transition routing paths to link the milestone node to subsequent canvas nodes.',
            image: '/images/docs/milestone_edges.png'
          }
        ],
        fields: [
          { name: 'milestoneName', type: 'String', description: 'Label detailing the completed goal.' }
        ],
        useCase: 'Tracking lead conversions, registration signups, checkout completions.',
        example: `{
  "id": "node-milestone-1",
  "type": "milestoneNode",
  "data": {
    "milestoneName": "User Email Captured"
  }
}`
      },
      {
        id: 'agentic-redirect',
        title: 'Redirect Node',
        description: 'Exits the Agentic Flow system and routes execution to another active channel or Fixed Flow intent directory.',
        images: [
          '/images/docs/agentic_redirect_node.png'
        ],
        sections: [
          {
            title: '1. Node Identity & Settings',
            content: 'Edit the node name inside the Node Identity properties to document the redirection point.',
            image: '/images/docs/redirect_node.png'
          },
          {
            title: '2. Select Redirect Type',
            content: 'Choose the destination type: 1) Flow (to redirect to a Fixed Flow layout), or 2) Live Chat / Queue transfer.',
            image: '/images/docs/redirect_node_type.png'
          },
          {
            title: '3. Select Variant Redirection Option',
            content: 'Choose Variant selection types from the dropdown options to determine exactly how context variables are processed.',
            image: '/images/docs/redirect_node_variant.png'
          },
          {
            title: '4. Assign Target Agent / Pool',
            content: 'Map redirection paths directly to specialized queues or specific live agent profiles in the dropdown selector.',
            image: '/images/docs/redirect_targetagent.png'
          }
        ],
        fields: [
          { name: 'redirectType', type: 'Enum', description: 'Redirection target type ("flow" or "livechat").' },
          { name: 'targetFlowId', type: 'String', description: 'Unique target fixed flow flow ID.' }
        ],
        useCase: 'Redirecting the user to a Fixed Flow billing intake form or transferring them to live chat specialists.',
        example: `{
  "id": "node-redirect-1",
  "type": "redirectNode",
  "data": {
    "redirectType": "flow",
    "targetFlowId": "fixed_billing_validation_id"
  }
}`
      },
      {
        id: 'agentic-action',
        title: 'Action Node',
        description: 'Configure conversational actions like forwarding to queue pools, executing REST APIs, or ending active calls.',
        images: [
          '/images/docs/agentic_action_node.png',
          '/images/docs/agentic_action_node_hangup.png',
          '/images/docs/agentic_action_node_webhook.png'
        ],
        sections: [
          {
            title: '1. Node Identity & Settings',
            content: 'Set a custom title for the action node in the Node Identity settings to keep the flow chart organized.',
            image: '/images/docs/action_node_namechagne.png'
          },
          {
            title: '2. Select Action Type',
            content: 'Use the Action Type dropdown to choose what function this node triggers: 1) API / Webhook, 2) Transfer (route call), or 3) Hangup.',
            image: '/images/docs/action_type.png'
          },
          {
            title: '3. API / Webhook Settings',
            content: 'When action type is Webhook, configure the Webhook URL, select the HTTP Method (GET, POST, etc.), toggle parameters (Query, Headers, Auth, Body), select the Save Response Variable, and click "Test API Webhook" to test connection.',
            image: '/images/docs/action_api.png'
          },
          {
            title: '4. Transfer Pool Settings',
            content: 'When action type is Transfer, select the Target Pool (e.g. Tech Support Pool, Billing Node, Sales Vector) to route the user to that queue.',
            image: '/images/docs/action_targetpools.png'
          },
          {
            title: '5. Hangup Action Settings',
            content: 'When action type is Hangup, configure an optional End Message to play/send to the user before closing the communication session.',
            image: '/images/docs/action_hangup.png'
          },
          {
            title: '6. API Webhook Edges Routing',
            content: 'For Webhook actions, configure conditional transition edges (e.g. checking response status codes or body values) to branch routes based on API success or failure.',
            image: '/images/docs/action_api_edges.png'
          }
        ],
        fields: [
          { name: 'actionType', type: 'Enum', description: 'Webhook, Transfer, or Hangup.' },
          { name: 'webhookUrl', type: 'String', description: 'Remote webhook endpoint for API Webhook actions.' },
          { name: 'targetPool', type: 'String', description: 'Destination user pool context for Transfer actions.' }
        ],
        useCase: 'Executing server webhooks, transferring calls, or ending active conversational chats.'
      },
      {
        id: 'agentic-note',
        title: 'Canvas Note',
        description: 'Write custom annotations on the React Flow canvas to label sections or add developer instructions.',
        images: [
          '/images/docs/agentic_canvas_note.png'
        ],
        fields: [
          { name: 'noteText', type: 'String', description: 'Description content written inside the box.' }
        ],
        useCase: 'Adding documentation, warnings, or design annotations directly on the layout canvas.'
      }
    ]
  },
  {
    id: 'vaultgate',
    title: 'Secret Manager Secure Keys',
    description: 'Secret Manager acts as a secure parameter store for managing third-party LLM, Webhook, TTS (Text-to-Speech), and STT (Speech-to-Text) credentials.',
    images: [
      '/images/docs/secretmanager_dashboard.png'
    ],
    items: [
      {
        id: 'vault-save',
        title: 'Registering Vault Keys',
        content: `To secure your API keys from client exposure, store them in the Secret Manager repository:
        
1. Open the **Secret Manager** module from the Dashboard sidebar.
2. Click **+ Register Secure Key**.
3. Supply a friendly name, select the provider/vendor type, specify the key category, and input the actual secret key value.
4. Once saved, the secret value is encrypted and masked on all subsequent UI requests.`,
        useCase: 'Keeping system credentials secure and referencing them safely by alias/ID instead of passing raw tokens in canvas nodes.',
        example: `// [Chip: Chat / LLM] - Example 1: OpenAI Production Key
{
  "name": "LiveChat Production Key",
  "provider": "OpenAI",
  "category": "chat",
  "value": "sk-proj-5F9gB2...dH8s"
}

// [Chip: Chat / LLM] - Example 2: Mistral API Key
{
  "name": "Mistral Production Key",
  "provider": "Mistral",
  "category": "chat",
  "value": "mis-key-8d2F9...3a8b"
}

// [Chip: Text-to-Speech] - Example 3: ElevenLabs Premium TTS Key
{
  "name": "ElevenLabs Premium TTS Key",
  "provider": "ElevenLabs",
  "category": "tts",
  "value": "el-api-91x09s...22f9"
}

// [Chip: Speech-to-Text] - Example 4: Deepgram STT transcription Key
{
  "name": "Deepgram Speech to Text API Key",
  "provider": "Deepgram",
  "category": "stt",
  "value": "dg-tok-77a83d...11c2"
}

// [Chip: Speech-to-Text] - Example 4.5: ElevenLabs STT transcription Key
{
  "name": "ElevenLabs Speech to Text API Key",
  "provider": "ElevenLabs",
  "category": "stt",
  "value": "el-api-88a03f...99d1"
}

// [Chip: Local Model] - Example 5: Ollama API Key (Empty/Local Bypass)
{
  "name": "Ollama Local API Key",
  "provider": "Ollama",
  "category": "chat",
  "value": "local-bypass-no-key-needed"
}

// [Chip: Custom Webhook] - Example 6: Custom Webhook Auth header key
{
  "name": "CRM Webhook Token",
  "provider": "Custom",
  "category": "utility",
  "value": "Bearer xyz123_prod_auth_key"
}`
      }
    ]
  },
  {
    id: 'agentstore',
    title: 'Agent Store Models',
    description: 'Model Management center for registering custom LLM connection configs linked to Secret Manager credentials.',
    images: [
      '/images/docs/agentstore_dashboard.png',
      '/images/docs/agentstore_register_model.png'
    ],
    items: [
      {
        id: 'store-save',
        title: 'Registering Managed Models',
        content: `To register a custom model in the Agent Store:

1. Open the **Agent Store** from the Dashboard sidebar.
2. Click **+ Add Model Configuration**.
3. Provide an intuitive display name, choose a provider matching your Vault API key, specify the base Model ID (e.g. gpt-4o, mistral-large, ollama models), and associate it with a pre-configured Vault API key.
4. Set the status to **Active** to make it available for Prompt Nodes in the Agentic Flow canvas.`,
        useCase: 'Providing LLMs to the agent system with custom temperature, model sizes, and specific api keys.',
        example: `// [Chip: OpenAI / Chat] - Example 1: Registering custom GPT-4o instance
{
  "name": "Customer Support GPT-4o",
  "provider": "OpenAI",
  "modelId": "gpt-4o",
  "category": "chat",
  "apiKeyId": "vault_key_openai_id_1",
  "status": "active"
}

// [Chip: Mistral / Chat] - Example 2: Registering Mistral Large model
{
  "name": "Agentic Reasoning Mistral",
  "provider": "Mistral",
  "modelId": "mistral-large-latest",
  "category": "chat",
  "apiKeyId": "vault_key_mistral_id_3",
  "status": "active"
}

// [Chip: Ollama / Local LLM] - Example 3: Local Llama 3 running via Ollama
{
  "name": "Ollama Local Llama 3 8B",
  "provider": "Ollama",
  "modelId": "llama3",
  "category": "chat",
  "apiKeyId": "vault_key_ollama_id_5",
  "status": "active"
}

// [Chip: ElevenLabs / Voice TTS] - Example 4: ElevenLabs TTS voice model config
{
  "name": "ElevenLabs Conversational Voice",
  "provider": "ElevenLabs",
  "modelId": "eleven_monolingual_v1",
  "category": "tts",
  "apiKeyId": "vault_key_elevenlabs_id_6",
  "status": "active"
}

// [Chip: Deepgram / Speech STT] - Example 5: Deepgram STT model configuration
{
  "name": "Deepgram Nova-2 Whisper STT",
  "provider": "Deepgram",
  "modelId": "nova-2-general",
  "category": "stt",
  "apiKeyId": "vault_key_deepgram_id_7",
  "status": "active"
}`
      }
    ]
  },
  {
    id: 'aiarchitect',
    title: 'AI Architect (Flow Generator)',
    description: 'Generate modular conversational flows automatically through interactive natural language requirements gathering.',
    items: [
      {
        id: 'ai-architect-workflow',
        title: 'Dual-Stage Brainstorm & Compile Pipeline',
        content: `The AI Architect system is divided into two distinct processing stages to maintain conversational cleanliness and ensure robust code compilation:

1. **Stage 1: Conversational Brainstorming (\`/api/ai-architect/brainstorm\`)**:
   - The user chats with the AI Architect in plain, natural language to outline their requirements.
   - The assistant asks clarifying questions one by one (such as agent name, description, sub-flows, fallback logic, variable storage, and agent queue routing).
   - Conversational parameters are strictly monitored to filter out code fences and JSON blocks, keeping the chat dialogue clean.
   - When requirement gathering finishes, the assistant summarizes the setup and confirms readiness using the key phrase:
     \`"Okay, I am fine with creation. This is what I decided: [Summary of design]. Do we need any changes?"\`

2. **Stage 2: Schema Compilation (\`/api/ai-architect/compile\`)**:
   - The frontend intercepts the key phrase and triggers a separate compilation request behind the scenes.
   - A low-temperature model processes the brainstorm transcript under strict instructions to construct a complete multi-flow JSON payload.
   - **Automated Database Seeding**:
     - **Dynamic Support Pools**: Automatically registers any referenced support queues (e.g., \`"Tech Support Pool"\`, \`"General Support Pool"\`) in the \`AgentPool\` database model and maps their system UUIDs.
     - **Context Variables**: Parses target variables (such as \`sys_user_query\`) via AST and pattern matchers, automatically creating them in the \`AgentVariable\` schema so the agent functions instantly without manual configuration.`,
        useCase: 'Auto-generating multi-flow trees, validating conditions, and auto-seeding DB context variables without manual coding.',
        example: `{
  "action": "create_agent",
  "name": "Voxora Support Dispatcher",
  "description": "Intelligent router that handles orders and support escalations",
  "flows": [
    {
      "name": "Welcome Flow",
      "isEntryPoint": true,
      "steps": [
        {
          "type": "text",
          "id": "step_greet",
          "data": { 
            "text": "Hello! I am the Voxora assistant. How can I help you today?", 
            "buttons": [] 
          }
        },
        {
          "type": "user_input",
          "id": "step_query",
          "data": { 
            "question": "What is the nature of your request?", 
            "validation": "text", 
            "saveToAttribute": "sys_user_query" 
          }
        },
        {
          "type": "if_else",
          "id": "step_check_order",
          "data": { 
            "matchType": "AND",
            "conditions": [{ "variableName": "sys_user_query", "operator": "Like", "value": "order" }],
            "targetFlowName": "Order Flow"
          }
        },
        {
          "type": "if_else",
          "id": "step_check_support",
          "data": { 
            "matchType": "AND",
            "conditions": [{ "variableName": "sys_user_query", "operator": "Like", "value": "support" }],
            "targetFlowName": "Support Flow"
          }
        },
        {
          "type": "flow_point",
          "id": "step_fallback",
          "data": { "targetFlowName": "Fallback Flow" }
        }
      ]
    },
    {
      "name": "Order Flow",
      "isEntryPoint": false,
      "steps": [
        {
          "type": "transfer_to_agent",
          "id": "step_transfer_tech",
          "data": { 
            "agentPoolId": "Tech Support Pool", 
            "reason": "User queried about their order details." 
          }
        }
      ]
    },
    {
      "name": "Support Flow",
      "isEntryPoint": false,
      "steps": [
        {
          "type": "transfer_to_agent",
          "id": "step_transfer_gen",
          "data": { 
            "agentPoolId": "General Support Pool", 
            "reason": "User is asking for general account support." 
          }
        }
      ]
    },
    {
      "name": "Fallback Flow",
      "isEntryPoint": false,
      "steps": [
        {
          "type": "text",
          "id": "step_sorry",
          "data": { 
            "text": "I didn't quite catch that. Let me route you to our standby team.", 
            "buttons": [] 
          }
        },
        {
          "type": "transfer_to_agent",
          "id": "step_fallback_transfer",
          "data": { 
            "agentPoolId": "General Pool", 
            "reason": "Unknown query fallback route." 
          }
        }
      ]
    }
  ]
}`
      }
    ]
  },
  {
    id: 'setupai',
    title: 'Setup AI',
    description: 'Configure conversational intelligence, intent recognition, entity extraction, and pipeline settings.',
    items: [
      {
        id: 'setupai-pipeline',
        title: 'AI Pipeline',
        description: 'Configure conversational intelligence, model execution pipelines, and cognitive search settings.',
        images: [
          '/images/docs/aipipeline_defaultpage.png'
        ],
        sections: [
          {
            title: 'Step 1: Open AI Pipeline Config',
            content: 'Navigate to the "AI Pipeline" menu tab under the Setup AI section on the sidebar to review the status of active pipeline modules.',
            image: '/images/docs/ai_execution_pipeline.png'
          },
          {
            title: 'Step 2: Enable Prompt-only Mode',
            content: 'To run a basic AI completion pipeline without vector retrieval, you can configure the active module list to execute only the Prompt module. Drag the prompt card into the active pipeline canvas.',
            image: '/images/docs/ai_pipeline_only_prompt.png'
          },
          {
            title: 'Step 3: Hook Up Cognitive Search',
            content: 'If you want to inject private knowledge base data, drag both the "Prompt" and "Cognitive Search" cards into the active pipeline. This configures the engine to query your vector databases before outputting responses.',
            image: '/images/docs/ai_pipeline_prompt_cognitivesearch.png'
          },
          {
            title: 'Step 4: Configure Full Execution (Classification + Search + Prompt)',
            content: 'For the ultimate autonomous setup, arrange all three modules sequentially: 1) Intent Classification to check for user intent or slot values, 2) Cognitive Search to extract knowledge base contexts, and 3) Prompt to compile the final answer.',
            image: '/images/docs/ai_pipeline_all3.png'
          }
        ]
      },
      {
        id: 'setupai-multiagent',
        title: 'Multi-Agent',
        description: 'Configure multi-agent groups and coordinator sub-agents.',
        isSubMenu: true,
        subItems: [
          {
            id: 'setupai-agentm',
            title: 'Agent M',
            description: 'Configure operational instructions, LLM model triggers, and response options for specialized sub-agents.',
            images: [
              '/images/docs/setupai_agentm_default.png'
            ],
            sections: [
              {
                title: 'Step 1: Open Agent M List',
                content: 'Navigate to "Agent M" under the "Multi-Agent" dropdown section in Setup AI. Here you will see the list of active agents. Click the "+ Add Agent" button in the top right to start creating a new sub-agent.',
                image: '/images/docs/Agent_M_setupai.png'
              },
              {
                title: 'Step 2: Configure Sub-Agent Settings',
                content: 'Define the sub-agent name and input specialized system prompt rules in the central card to specify the exact behavior and policies for this micro-agent.',
                image: '/images/docs/setupai_agentm_config.png'
              },
              {
                title: 'Step 3: Tune Settings and Tools Sidebar',
                content: 'Use the right-hand options sidebar to customize the model engine, temperature thresholds, and select active tools (such as Transition/Flow redirect or Knowledge Base Qdrant) that the sub-agent is allowed to invoke.',
                image: '/images/docs/setupai_agentm_settings.png'
              }
            ]
          }
        ]
      },
      {
        id: 'setupai-prompt',
        title: 'Prompt',
        description: 'Configure global LLM prompt settings, system behaviors, and default AI instructions.',
        images: [
          '/images/docs/setupai_prompt_default.png'
        ],
        sections: [
          {
            title: 'Step 1: Create a Prompt Template',
            content: 'Navigate to "Prompt" in the Setup AI menu list. Click the "+ Create Prompt" button to open the full-screen prompt architect window.',
            image: '/images/docs/setupai_addprompt.png'
          },
          {
            title: 'Step 2: Write Prompt Instructions',
            content: 'Draft the name of the template and compose your system instructions in the central prompt editing canvas. This template will govern LLM behavior during prompt pipeline steps.',
            image: '/images/docs/setupai_prompt.png'
          },
          {
            title: 'Step 3: Configure Settings Panel',
            content: 'Use the right settings panel to assign a Category (Custom, System, or Classification), link post-processing snippets, and adjust model settings like temperature, engine type, and max tokens.',
            image: '/images/docs/setupai_prompt_settings.png'
          }
        ]
      },
      {
        id: 'setupai-snippets',
        title: 'Snippets',
        description: 'Configure custom inline JavaScript evaluations for advanced data processing.',
        images: [
          '/images/docs/setupai_snippet_defaultpage.png'
        ],
        sections: [
          {
            title: 'Step 1: Open Snippets Panel',
            content: 'Navigate to the "Snippets" tab in the Setup AI sidebar menu list to view all created JavaScript scripts.',
            image: '/images/docs/setupai_snipept.png'
          },
          {
            title: 'Step 2: Write Custom JS script & Run Tests',
            content: 'Click the "+ Add Snippet" button. Write your async JavaScript logic inside the code editor. Access session variables using the `params` argument, execute logic, and return an object with keys matching the variables you want to update. Use the test panel to mock values and validate code correctness.',
            image: '/images/docs/setupai_snippet_testnode.png'
          },
          {
            title: 'Step 3: Execute Snippet in Fixed Flow (Canvas Node)',
            content: 'To use your snippet, drag and drop the "Snippet" node onto the flowchart canvas. Double-click the node to open settings, and select your script from the dropdown to run it.',
            image: '/images/docs/snippet_node.png'
          }
        ]
      },
      {
        id: 'setupai-intentslot',
        title: 'Intent + Slot',
        description: 'Manage conversational NLU, training variations, slot extraction, and custom context definitions.',
        isSubMenu: true,
        subItems: [
          {
            id: 'setupai-intents',
            title: 'Intents',
            description: 'Define conversational goals, add variations, set confidence thresholds, and map matches to actions.',
            images: [
              '/images/docs/setupai_intent_defaultpage.png'
            ],
            sections: [
              {
                title: 'Step 1: Open Intents Dashboard',
                content: 'Navigate to "Intents" sub-tab under the "Intent + Slot" section in Setup AI to view all existing intents trained in your system.',
                image: '/images/docs/intent.png'
              },
              {
                title: 'Step 2: Create a New Intent',
                content: 'Click the "+ Add Intent" button. Define the intent name, input 5-10 phrase variations, and configure parameter slot variables.',
                image: '/images/docs/add_intent.png'
              },
              {
                title: 'Step 3: Configure Response Replies',
                content: 'Under the "Bot replies with" settings dropdown, select either TEXT, FLOW, or DIALOG. Input the target reply content that will execute when the user intent is successfully matched.',
                image: '/images/docs/intent_bot_reply.png'
              }
            ]
          },
          {
            id: 'setupai-entities',
            title: 'Entities',
            description: 'Extract metadata parameters (like dates, numbers, or locations) from client utterances.',
            images: [
              '/images/docs/setupai_entity_defaultpage.png'
            ],
            sections: [
              {
                title: 'Step 1: Open Entities Tab',
                content: 'Navigate to the "Entities" sub-tab under the "Intent + Slot" sidebar section to view all custom parameters.',
                image: '/images/docs/setupai_entity_defaultpage.png'
              },
              {
                title: 'Step 2: Add Custom Entity Form',
                content: 'Click the "+ Add Entity" button in the top right of the Entities dashboard to open the entity creation screen.',
                image: '/images/docs/setupai_entity_add.png'
              },
              {
                title: 'Step 3: Define Entity Values & Synonyms',
                content: 'Specify your Entity Name. Define reference values and optional synonyms (e.g., reference: "restaurant", synonyms: "cafe", "bistro", "diner") and click "Save Entity".',
                image: '/images/docs/setupai_entity_values.png'
              },
              {
                title: 'Step 4: Map Slots to Intents',
                content: 'Add entity slots inside your Intents page to capture and save these parameters during live user conversations.',
                image: '/images/docs/setupai_entity_slot_select.png'
              }
            ]
          },
          {
            id: 'setupai-intentgroups',
            title: 'Intent Groups',
            description: 'Group related intents to bundle similar training categories.',
            sections: [
              {
                title: 'Step 1: Open Intent Groups',
                content: 'Navigate to the "Intent Groups" sub-tab under the "Intent + Slot" section on the Setup AI sidebar menu.'
              },
              {
                title: 'Step 2: Add New Intent Group',
                content: 'Click the "+ Add Intent Group" button in the upper right. Provide a name and a description for the group.',
                image: '/images/docs/add_intent_group.png'
              },
              {
                title: 'Step 3: Add Intents to Group',
                content: 'Inside the newly created Intent Group, select and add training intents to bundle them under this group container.',
                image: '/images/docs/intent_group_adding_intent.png'
              }
            ]
          }
        ]
      },
      {
        id: 'setupai-voice',
        title: 'Voice AI / Call',
        description: 'Configure ElevenLabs voice synthesis properties, language settings, and call timeout triggers.',
        images: [
          '/images/docs/voice_config.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'Configure ElevenLabs model voices, text-to-speech reading speeds, pitch settings, language codes, and timeout limits (e.g. voicemail triggers) for voice/phone call integrations.'
          }
        ]
      },
      {
        id: 'setupai-test',
        title: 'Test AI',
        description: 'Test your NLU classification and pipeline in the sandbox simulator.',
        images: [
          '/images/docs/test_ai.png'
        ],
        sections: [
          {
            title: 'How It Works',
            content: 'Type mock messages in the sandbox chat simulator to see matched intent names, model confidence scores, extracted slots, and vector database cognitive search context matches.'
          }
        ]
      }
    ]
  },
  {
    id: 'variables',
    title: 'Variables',
    description: 'Manage custom flow session parameters, system variables, and data mapping fields.',
    items: [
      {
        id: 'variables-overview',
        title: 'Variables Manager',
        description: 'Create and modify custom parameter keys to store conversational session data.',
        images: [
          '/images/docs/variables_defaultpage.png'
        ],
        sections: [
          {
            title: 'Step 1: Open Variables Manager',
            content: 'Navigate to the "Variables" tab inside the flow workspace. Here you can review, search, and manage all variables configured for this agent.',
            image: '/images/docs/variables_defaultpage.png'
          },
          {
            title: 'Step 2: Define Variable & Select Type',
            content: 'Type your Variable Name. Select the data type (String, Number, Boolean, Date, or JSON) from the dropdown list. Set an optional default starting value, and click "+ Create Variable".',
            image: '/images/docs/variables_select_type.png'
          },
          {
            title: 'Step 3: Review Created Variables',
            content: 'Newly created custom variables appear immediately in the "Custom Variables" list where they can be edited or deleted as needed.',
            image: '/images/docs/variables_created.png'
          }
        ]
      }
    ]
  },
  {
    id: 'knowledgebase',
    title: 'Knowledge Base',
    description: 'Upload and index documents to Qdrant vector databases for Cognitive Search context injection.',
    items: [
      {
        id: 'knowledge-overview',
        title: 'Knowledge Base Manager',
        description: 'Manage PDF, TXT, and DOCX vector database resources.',
        images: [
          '/images/docs/knowledgebase_defaultpage.png'
        ],
        sections: [
          {
            title: 'Step 1: Open Knowledge Base Manager',
            content: 'Navigate to the "Knowledge Base" tab in the flow workspace to configure scraper, snippet, and document resources.',
            image: '/images/docs/knowledgebase_defaultpage.png'
          },
          {
            title: 'Step 2: Sync Resources (Scrape URLs, Snippets, Excel)',
            content: 'Choose your sync source: 1) Input a target URL to scrape web pages, 2) Write custom text snippets for quick context briefs, or 3) Upload XLSX spreadsheet catalogs. Matched text chunks are embedded and indexed automatically in your private collection.'
          }
        ]
      }
    ]
  },
  {
    id: 'activity',
    title: 'Activity Logs',
    description: 'Review real-time conversational execution traces, debug payloads, and API status codes.',
    items: [
      {
        id: 'activity-overview',
        title: 'Activity Logs Hub',
        description: 'Audit chatbot interaction histories and block-by-block transitions.',
        images: [
          '/images/docs/activity_defaultpage.png'
        ],
        sections: [
          {
            title: 'Step 1: Open Activity & User Sessions',
            content: 'Navigate to the "Activity" tab to view real-time logs of active and ended chatbot sessions. Use date scopes to filter logs, and click "Export JSON" to export full dialogue transcripts.',
            image: '/images/docs/activity_defaultpage.png'
          },
          {
            title: 'Step 2: Check Real-time Agent Assist Recommendations',
            content: 'Click the "Agent Assist" sub-tab on the sidebar. This dashboard displays suggested next responses, real-time client sentiment levels (neutral, positive, negative), and AI summary briefs.',
            image: '/images/docs/activity_agent_assist.png'
          },
          {
            title: 'Step 3: Track API and Webhook Node Executions',
            content: 'Click the "API Logs" sub-tab on the sidebar to audit webhook integrations. Review average API response latencies, success rate percentages, and individual transaction response codes.',
            image: '/images/docs/activity_api_logs.png'
          },
          {
            title: 'Step 4: Check Studio Canvas Audit Trails',
            content: 'Click the "Audit Trails" sub-tab on the sidebar to review a chronological log of flow canvas events, such as studio space initializations, block updates, saves, or node deletions.',
            image: '/images/docs/activity_audit_trails.png'
          }
        ]
      }
    ]
  },
  {
    id: 'configure',
    title: 'Configure Settings',
    description: 'System-wide settings for milestones tracking, conversion funnels, completions analytics, and voice configurations.',
    items: [
      {
        id: 'configure-goals',
        title: 'Goals Configuration',
        description: 'Track goal completions and conversion metrics across conversation sessions using Milestone nodes.',
        images: [
          '/images/docs/configure_goals.png'
        ],
        sections: [
          {
            title: 'Goals Dashboard',
            content: 'Open the "Configure" header and select "Goals". This dashboard displays conversion statistics compiled from Milestone nodes set to Goal type.'
          }
        ]
      },
      {
        id: 'configure-stages',
        title: 'Stages Configuration',
        description: 'Manage conversational funnel steps and customer journey milestones defined in your canvas.',
        images: [
          '/images/docs/configure_stages.png'
        ],
        sections: [
          {
            title: 'Stages Funnel',
            content: 'Select the "Stages" tab. Define and measure step-by-step progress along the conversational path using Milestone nodes set to Stage type.'
          }
        ]
      },
      {
        id: 'configure-completions',
        title: 'Completions Logs',
        description: 'Track how many times user conversation sessions successfully reached a final/ended state.',
        images: [
          '/images/docs/configure_completions.png'
        ],
        sections: [
          {
            title: 'Completions Dashboard',
            content: 'Select the "Completions" tab to review total session starts, completed sessions, overall completion percentages, and detailed timestamps logs.'
          }
        ]
      },
      {
        id: 'configure-voice-call',
        title: 'Voice AI / Call Settings',
        description: 'Configure global Text-to-Speech (TTS) and Speech-to-Text (STT) properties.',
        images: [
          '/images/docs/configure_voice_call.png'
        ],
        sections: [
          {
            title: 'Voice AI Properties',
            content: 'Select the "Voice AI / Call" tab. Set the Voice Agent TTS Provider/Model, STT Model, Speech Language, Voice speed Rate, Pitch variables, Missed Call/Voicemail Timeouts, and audit call recordings.'
          }
        ]
      }
    ]
  },
  {
    id: 'livechat',
    title: 'Live Chat Workspace',
    description: 'Manage live support pools, assign support staff, and audit queue transactions.',
    images: [
      '/images/docs/livechat_pools.png'
    ],
    items: [
      {
        id: 'livechat-pools',
        title: 'Support Pools Management',
        description: 'Organize department support pools and manage client routing targets.',
        images: [
          '/images/docs/livechat_pools.png'
        ],
        sections: [
          {
            title: 'Live Support Pools',
            content: 'Navigate to the "Live Chat Workspace" from the sidebar. Here you can monitor active support pools (e.g. Tech Support, Billing, Sales), track assigned staff counts, and create new queues.',
            image: '/images/docs/livechat_pools.png'
          }
        ]
      }
    ]
  },
  {
    id: 'script',
    title: 'Distribution Hub',
    description: 'Deploy your web chat widget and customize aesthetic components.',
    images: [
      '/images/docs/script_distribution.png'
    ],
    items: [
      {
        id: 'script-embed',
        title: 'Widget Injection Script',
        description: 'Compile integration files for custom web frameworks.',
        images: [
          '/images/docs/script_distribution.png'
        ],
        sections: [
          {
            title: 'Compile Injection Code',
            content: 'Select the target agent, choose your target platform (Vanilla JS, PHP, React JSX, Flutter, Android), customize launcher mode and widget aesthetics, and click "Compile JavaScript Injection Code" to get your code snippet.',
            image: '/images/docs/script_distribution.png'
          }
        ]
      }
    ]
  }
];
