const prisma = require('./src/lib/prisma');

async function main() {
  console.log('Seeding database...');

  // Find or create default admin user
  let user = await prisma.user.findUnique({
    where: { email: 'admin@enterprise.com' }
  });
  if (!user) {
    user = await prisma.user.create({
      data: {
        email: 'admin@enterprise.com',
        passwordHash: '$2a$10$3V7f0oniXbsrI.ih5eQROeCGlQiL9.8TML4d0jB7/4MDKSK.e5oG6',
        firstName: 'Demo',
        lastName: 'Admin',
        businessName: 'LivePOS Demo Corp',
        mobileNumber: '9876543210',
        category: 'Technology',
        country: 'India',
      },
    });
    console.log('Created admin user.');
  } else {
    console.log('Admin user already exists.');
  }

  // Find or create workspace
  let workspace = await prisma.workspace.findFirst({
    where: { ownerId: user.id }
  });
  if (!workspace) {
    workspace = await prisma.workspace.create({
      data: {
        name: 'Demo Workspace',
        planType: 'enterprise',
        ownerId: user.id,
      },
    });
    console.log('Created workspace.');
  } else {
    console.log('Workspace already exists.');
  }

  // Find or create agent
  let agent = await prisma.agent.findFirst({
    where: { workspaceId: workspace.id, name: 'Demo Agentic Agent' }
  });
  if (!agent) {
    agent = await prisma.agent.create({
      data: {
        workspaceId: workspace.id,
        createdById: user.id,
        name: 'Demo Agentic Agent',
        framework: 'agenticflow',
        status: 'draft',
      },
    });
    console.log('Created agent.');
  } else {
    console.log('Agent already exists.');
  }

  // Find or create agent flow
  let agentFlow = await prisma.agentFlow.findFirst({
    where: { agentId: agent.id, variantName: 'Default' }
  });
  if (!agentFlow) {
    await prisma.agentFlow.create({
      data: {
        agentId: agent.id,
        variantName: 'Default',
        nodes: [
          {
            id: 'node_start_init',
            type: 'startNode',
            position: { x: 150, y: 250 },
            deletable: false,
            data: { label: 'Start Node' },
          },
        ],
        edges: [],
      },
    });
    console.log('Created default agent flow.');
  } else {
    console.log('Default agent flow already exists.');
  }

  console.log('Seed complete:', { userId: user.id, agentId: agent.id });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

