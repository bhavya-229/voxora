const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const targetId = '11198254-26ab-4089-9ae0-fc488814f4d0';
  console.log(`Searching for ID: ${targetId}`);

  // Search User
  try {
    const user = await prisma.user.findUnique({ where: { id: targetId } });
    if (user) console.log('Found in User table:', user.email);
  } catch (e) {}

  // Search Workspace
  try {
    const ws = await prisma.workspace.findUnique({ where: { id: targetId } });
    if (ws) console.log('Found in Workspace table:', ws.name);
  } catch (e) {}

  // Search Agent
  try {
    const agent = await prisma.agent.findUnique({ where: { id: targetId } });
    if (agent) console.log('Found in Agent table:', agent.name);
  } catch (e) {}

  // Search AgentFlow
  try {
    const flow = await prisma.agentFlow.findUnique({ where: { id: targetId } });
    if (flow) console.log('Found in AgentFlow table:', flow.variantName);
  } catch (e) {}

  // Search FixedFlowFlow
  try {
    const fff = await prisma.fixedFlowFlow.findUnique({ where: { id: targetId } });
    if (fff) console.log('Found in FixedFlowFlow table:', fff.name);
  } catch (e) {}
}

main().catch(console.error).finally(() => prisma.$disconnect());
