const prisma = require('./src/lib/prisma');
const { v4: uuidv4 } = require('uuid');

async function main() {
  console.log('Seeding updated Restaurant Manager Agentic Flow for all users...');

  // 1. Get all users
  const users = await prisma.user.findMany({
    include: {
      workspaces: true
    }
  });

  if (users.length === 0) {
    console.error('❌ Error: No users found in database.');
    process.exit(1);
  }

  // 2. Variables definition
  const variables = [
    { name: 'floor_name', type: 'string' },
    { name: 'item_name', type: 'string' },
    { name: 'item_price', type: 'number' },
    { name: 'category_name', type: 'string' },
    { name: 'is_available', type: 'boolean' },
    { name: 'staff_name', type: 'string' },
    { name: 'staff_email', type: 'string' },
    { name: 'staff_role', type: 'string' },
    { name: 'role_name', type: 'string' },
    { name: 'api_response', type: 'string' },
    { name: 'remove_items_list', type: 'json' }
  ];

  // 3. Define Flow Nodes and Edges
  const nodes = [
    {
      id: 'node_start_init',
      type: 'startNode',
      position: { x: 50, y: 350 },
      deletable: false,
      data: {
        label: 'Start Node',
        globalSystemPrompt: 'You are an AI operations assistant for a Restaurant Manager. You help check layouts, update staff roles, and manage menus.',
        provider: 'groq',
        model: 'llama-3.3-70b-versatile'
      }
    },
    {
      id: 'node_ask_manager',
      type: 'promptNode',
      position: { x: 300, y: 350 },
      data: {
        label: 'Operations Options',
        isStatic: false,
        useAI: true,
        promptText: 'Hello Manager! How can I assist you with operations today? Select an option below or ask a question.',
        saveUserResponse: true,
        assignedVariable: 'sys_last_message',
        responseType: 'quick_reply',
        quickReplies: [
          { label: 'Check Table Layout' },
          { label: 'Update Staff Role' },
          { label: 'Manage Menu' }
        ],
        edgesList: [
          { id: 'edge_goto_tables', condition: 'Manager wants to check layouts or table status', target: 'node_call_tables_api' },
          { id: 'edge_goto_staff', condition: 'Manager wants to update staff roles', target: 'node_staff_role_steps' },
          { id: 'edge_goto_menu', condition: 'Manager wants to manage the menu', target: 'node_manage_menu_options' }
        ]
      }
    },

    // --- BRANCH 1: TABLES LAYOUT ---
    {
      id: 'node_call_tables_api',
      type: 'apiNode',
      position: { x: 650, y: 50 },
      data: {
        label: 'GET Floor Layout API',
        actionType: 'Webhook / API Trigger',
        webhookUrl: 'http://localhost:3001/api/restaurant/tables',
        webhookMethod: 'GET',
        saveResponseVariable: 'api_response',
        edgesList: [
          { id: 'edge_tables_done', condition: 'Always proceed after retrieval', target: 'node_tables_reply' }
        ]
      }
    },
    {
      id: 'node_tables_reply',
      type: 'promptNode',
      position: { x: 950, y: 50 },
      data: {
        label: 'Format Layout Response',
        isStatic: false,
        useAI: true,
        promptText: 'Format the following JSON layout of floors and tables into a clean, bulleted list grouped by floor name: {{api_response}}. At the end, ask if they need anything else.',
        responseType: 'quick_reply',
        quickReplies: [
          { label: 'Update Staff Role' },
          { label: 'Manage Menu' },
          { label: 'Main Menu' }
        ],
        edgesList: [
          { id: 'edge_tables_back', condition: 'Manager selects option or replies', target: 'node_ask_manager' }
        ]
      }
    },

    // --- BRANCH 2: STAFF ROLE STEPS ---
    {
      id: 'node_staff_role_steps',
      type: 'promptNode',
      position: { x: 650, y: 220 },
      data: {
        label: 'Staff Role Change Instructions',
        isStatic: true,
        useAI: false,
        promptText: 'To update a staff member\'s role, please do the following:\n\n1. Find or verify the staff member\'s display name or username.\n2. Determine their new role (e.g. waiter, chef, host).\n3. Send the instruction like: *Assign waiter to John*.\n\nWhat would you like to do next?',
        responseType: 'quick_reply',
        quickReplies: [
          { label: 'Check Table Layout' },
          { label: 'Manage Menu' },
          { label: 'Main Menu' }
        ],
        edgesList: [
          { id: 'edge_staff_back', condition: 'Manager selects option or replies', target: 'node_ask_manager' }
        ]
      }
    },

    // --- BRANCH 3: MANAGE MENU OPTIONS ---
    {
      id: 'node_manage_menu_options',
      type: 'promptNode',
      position: { x: 650, y: 450 },
      data: {
        label: 'Menu Sub-Options',
        isStatic: true,
        useAI: false,
        promptText: 'Manage Menu:\nWould you like to remove an item, create a new category, or update/add items to the menu?',
        responseType: 'quick_reply',
        quickReplies: [
          { label: 'Create Menu' },
          { label: 'Update Menu' },
          { label: 'Remove Menu' }
        ],
        edgesList: [
          { id: 'edge_goto_create', condition: 'Manager selects Create Menu', target: 'node_create_menu_prompt' },
          { id: 'edge_goto_update', condition: 'Manager selects Update Menu', target: 'node_update_menu_prompt' },
          { id: 'edge_goto_remove', condition: 'Manager selects Remove Menu', target: 'node_remove_menu_fetch' }
        ]
      }
    },

    // SUB-BRANCH A: CREATE MENU CATEGORY
    {
      id: 'node_create_menu_prompt',
      type: 'promptNode',
      position: { x: 950, y: 300 },
      data: {
        label: 'Ask Category Name',
        isStatic: true,
        useAI: false,
        promptText: 'What is the name of the new menu category you would like to create (e.g. Beverages, Desserts)?',
        saveUserResponse: true,
        assignedVariable: 'category_name',
        edgesList: [
          { id: 'edge_category_name_entered', condition: 'Manager enters category name', target: 'node_call_create_category_api' }
        ]
      }
    },
    {
      id: 'node_call_create_category_api',
      type: 'apiNode',
      position: { x: 1250, y: 300 },
      data: {
        label: 'POST Create Category API',
        actionType: 'Webhook / API Trigger',
        webhookUrl: 'http://localhost:3001/api/restaurant/category',
        webhookMethod: 'POST',
        webhookHeaders: '{"Content-Type":"application/json"}',
        webhookBody: '{\n  "category_name": "{{category_name}}"\n}',
        saveResponseVariable: 'api_response',
        edgesList: [
          { id: 'edge_category_api_done', condition: 'Category created', target: 'node_create_menu_success' }
        ]
      }
    },
    {
      id: 'node_create_menu_success',
      type: 'promptNode',
      position: { x: 1550, y: 300 },
      data: {
        label: 'Category Creation Confirmation',
        isStatic: true,
        useAI: false,
        promptText: 'Menu category created successfully!',
        responseType: 'quick_reply',
        quickReplies: [
          { label: 'Manage Menu' },
          { label: 'Main Menu' }
        ],
        edgesList: [
          { id: 'edge_create_back', condition: 'Manager selects navigation choice', target: 'node_ask_manager' }
        ]
      }
    },

    // SUB-BRANCH B: UPDATE MENU ITEM (ADD)
    {
      id: 'node_update_menu_prompt',
      type: 'promptNode',
      position: { x: 950, y: 480 },
      data: {
        label: 'Ask Item Details',
        isStatic: false,
        useAI: true,
        promptText: 'Which item would you like to add? Please specify the name, category, and price (e.g. Spaghetti, Main Course, 18).',
        saveUserResponse: true,
        assignedVariable: 'sys_last_message',
        edgesList: [
          { id: 'edge_menu_item_parsed', condition: 'Item details parsed', target: 'node_call_menu_api' }
        ]
      }
    },
    {
      id: 'node_call_menu_api',
      type: 'apiNode',
      position: { x: 1250, y: 480 },
      data: {
        label: 'POST Add Menu Item API',
        actionType: 'Webhook / API Trigger',
        webhookUrl: 'http://localhost:3001/api/restaurant/menu',
        webhookMethod: 'POST',
        webhookHeaders: '{"Content-Type":"application/json"}',
        webhookBody: '{\n  "item_name": "{{item_name}}",\n  "price": "{{item_price}}",\n  "category_name": "{{category_name}}"\n}',
        saveResponseVariable: 'api_response',
        edgesList: [
          { id: 'edge_menu_api_done', condition: 'Item created in catalog', target: 'node_update_menu_success' }
        ]
      }
    },
    {
      id: 'node_update_menu_success',
      type: 'promptNode',
      position: { x: 1550, y: 480 },
      data: {
        label: 'Item Addition Confirmation',
        isStatic: true,
        useAI: false,
        promptText: 'Item added successfully!',
        responseType: 'quick_reply',
        quickReplies: [
          { label: 'Manage Menu' },
          { label: 'Main Menu' }
        ],
        edgesList: [
          { id: 'edge_update_back', condition: 'Manager selects navigation choice', target: 'node_ask_manager' }
        ]
      }
    },

    // SUB-BRANCH C: REMOVE MENU ITEM
    {
      id: 'node_remove_menu_fetch',
      type: 'apiNode',
      position: { x: 950, y: 680 },
      data: {
        label: 'GET Menu Deletion Choices',
        actionType: 'Webhook / API Trigger',
        webhookUrl: 'http://localhost:3001/api/restaurant/menu/remove-choices',
        webhookMethod: 'GET',
        saveResponseVariable: 'remove_items_list',
        edgesList: [
          { id: 'edge_remove_choices_fetched', condition: 'Choices retrieved', target: 'node_remove_menu_prompt' }
        ]
      }
    },
    {
      id: 'node_remove_menu_prompt',
      type: 'promptNode',
      position: { x: 1250, y: 680 },
      data: {
        label: 'Select Item to Delete',
        isStatic: true,
        useAI: false,
        promptText: 'Which item would you like to remove from the menu?',
        responseType: 'quick_reply',
        quickReplies: [
          { label: '{{remove_items_list}}' }
        ],
        saveUserResponse: true,
        assignedVariable: 'item_name',
        edgesList: [
          { id: 'edge_item_selected', condition: 'Item selected for deletion', target: 'node_call_remove_menu_api' }
        ]
      }
    },
    {
      id: 'node_call_remove_menu_api',
      type: 'apiNode',
      position: { x: 1550, y: 680 },
      data: {
        label: 'DELETE Menu Item API',
        actionType: 'Webhook / API Trigger',
        webhookUrl: 'http://localhost:3001/api/restaurant/menu',
        webhookMethod: 'DELETE',
        webhookHeaders: '{"Content-Type":"application/json"}',
        webhookBody: '{\n  "item_name": "{{item_name}}"\n}',
        saveResponseVariable: 'api_response',
        edgesList: [
          { id: 'edge_remove_api_done', condition: 'Item deleted', target: 'node_remove_menu_success' }
        ]
      }
    },
    {
      id: 'node_remove_menu_success',
      type: 'promptNode',
      position: { x: 1850, y: 680 },
      data: {
        label: 'Deletion Confirmation',
        isStatic: true,
        useAI: false,
        promptText: 'Menu item deleted successfully!',
        responseType: 'quick_reply',
        quickReplies: [
          { label: 'Manage Menu' },
          { label: 'Main Menu' }
        ],
        edgesList: [
          { id: 'edge_remove_back', condition: 'Manager selects navigation choice', target: 'node_ask_manager' }
        ]
      }
    }
  ];

  const edges = [
    { id: 'e_start_ask', source: 'node_start_init', target: 'node_ask_manager', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    
    // Main branches
    { id: 'e_ask_tables', source: 'node_ask_manager', target: 'node_call_tables_api', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    { id: 'e_ask_staff', source: 'node_ask_manager', target: 'node_staff_role_steps', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    { id: 'e_ask_menu', source: 'node_ask_manager', target: 'node_manage_menu_options', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    
    // Tables loopback
    { id: 'e_tables_reply', source: 'node_call_tables_api', target: 'node_tables_reply', type: 'default', style: { stroke: '#aa85a1', strokeWidth: 2 } },
    { id: 'e_tables_back', source: 'node_tables_reply', target: 'node_ask_manager', type: 'default', style: { stroke: '#aa85a1', strokeWidth: 2 } },
    
    // Staff loopback
    { id: 'e_staff_back', source: 'node_staff_role_steps', target: 'node_ask_manager', type: 'default', style: { stroke: '#aa85a1', strokeWidth: 2 } },

    // Menu Branching
    { id: 'e_menu_create', source: 'node_manage_menu_options', target: 'node_create_menu_prompt', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    { id: 'e_menu_update', source: 'node_manage_menu_options', target: 'node_update_menu_prompt', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    { id: 'e_menu_remove', source: 'node_manage_menu_options', target: 'node_remove_menu_fetch', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },

    // Category sub-branch
    { id: 'e_create_api', source: 'node_create_menu_prompt', target: 'node_call_create_category_api', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    { id: 'e_create_success', source: 'node_call_create_category_api', target: 'node_create_menu_success', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    { id: 'e_create_back', source: 'node_create_menu_success', target: 'node_ask_manager', type: 'default', style: { stroke: '#aa85a1', strokeWidth: 2 } },

    // Item creation sub-branch
    { id: 'e_update_api', source: 'node_update_menu_prompt', target: 'node_call_menu_api', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    { id: 'e_update_success', source: 'node_call_menu_api', target: 'node_update_menu_success', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    { id: 'e_update_back', source: 'node_update_menu_success', target: 'node_ask_manager', type: 'default', style: { stroke: '#aa85a1', strokeWidth: 2 } },

    // Item deletion sub-branch
    { id: 'e_remove_fetch', source: 'node_remove_menu_fetch', target: 'node_remove_menu_prompt', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    { id: 'e_remove_api', source: 'node_remove_menu_prompt', target: 'node_call_remove_menu_api', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    { id: 'e_remove_success', source: 'node_call_remove_menu_api', target: 'node_remove_menu_success', type: 'default', style: { stroke: '#714B67', strokeWidth: 2 } },
    { id: 'e_remove_back', source: 'node_remove_menu_success', target: 'node_ask_manager', type: 'default', style: { stroke: '#aa85a1', strokeWidth: 2 } }
  ];

  // 4. Iterate over users
  for (const user of users) {
    const workspace = user.workspaces[0];
    if (!workspace) {
      console.log(`⚠️ User ${user.email} has no workspace. Skipping.`);
      continue;
    }

    console.log(`Seeding Restaurant Manager Bot for user: ${user.email}...`);

    let agent = await prisma.agent.findFirst({
      where: {
        workspaceId: workspace.id,
        name: 'Restaurant Manager Assistant'
      }
    });

    if (!agent) {
      agent = await prisma.agent.create({
        data: {
          id: uuidv4(),
          workspaceId: workspace.id,
          createdById: user.id,
          name: 'Restaurant Manager Assistant',
          framework: 'agenticflow',
          status: 'active',
          useCase: 'Restaurant Operations Manager Helper'
        }
      });
      console.log(`✅ Created agent for ${user.email}`);
    }

    // Seeding Variables
    for (const v of variables) {
      const existingVar = await prisma.agentVariable.findFirst({
        where: { agentId: agent.id, name: v.name }
      });
      if (!existingVar) {
        await prisma.agentVariable.create({
          data: {
            agentId: agent.id,
            name: v.name,
            type: v.type,
            value: ''
          }
        });
      }
    }

    // Seeding AgentFlow
    const flow = await prisma.agentFlow.findFirst({
      where: {
        agentId: agent.id,
        variantName: 'Default'
      }
    });

    if (!flow) {
      await prisma.agentFlow.create({
        data: {
          id: uuidv4(),
          agentId: agent.id,
          variantName: 'Default',
          nodes: nodes,
          edges: edges,
          version: 3
        }
      });
      console.log(`✅ Seeded AgentFlow for ${user.email}`);
    } else {
      await prisma.agentFlow.update({
        where: { id: flow.id },
        data: {
          nodes: nodes,
          edges: edges,
          version: 3
        }
      });
      console.log(`✅ Updated AgentFlow for ${user.email}`);
    }
  }

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
