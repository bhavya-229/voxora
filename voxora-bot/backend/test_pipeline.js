const { executePipeline } = require('./src/services/aiPipelineService');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // Use the exact agentId and groupId from db
  const agentId = '598733fa-596f-4515-97ba-212bfd6b2c3b';
  const groupId = 'c522b8e4-12b2-4846-bafb-324c11ddad00';

  const res = await executePipeline(
    agentId,
    "Do you have any apartments available?",
    groupId,
    [],
    {}
  );
  
  console.log("Pipeline Result:");
  console.dir(res, { depth: null });
}

main().finally(() => prisma.$disconnect());
