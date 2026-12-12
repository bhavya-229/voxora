const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const flows = await prisma.agentFlow.findMany({
    orderBy: { updatedAt: 'desc' }
  });
  console.log("=== AGENT FLOWS ===");
  for (const flow of flows) {
    console.log(`Flow ID: ${flow.id}`);
    console.log(`Variant Name: ${flow.variantName}`);
    console.log(`Agent ID: ${flow.agentId}`);
    try {
      const nodes = typeof flow.nodes === 'string' ? JSON.parse(flow.nodes) : flow.nodes;
      const edges = typeof flow.edges === 'string' ? JSON.parse(flow.edges) : flow.edges;
      console.log(`Nodes Count: ${nodes.length}`);
      console.log(`Edges Count: ${edges.length}`);
      console.log("Nodes detail:");
      nodes.forEach(n => {
        console.log(`  - Node: ${n.id} (${n.type}) | Label: ${n.data?.label || ''} | Static: ${n.data?.isStatic} | Global: ${n.data?.globalNode} | skipInput: ${n.data?.skipInput}`);
      });
      console.log("Edges detail:");
      edges.forEach(e => {
        console.log(`  - Edge: ${e.source} -> ${e.target} (${e.sourceHandle || 'default'})`);
      });
    } catch(e) {
      console.log("Error parsing nodes/edges", e);
    }
    console.log("-----------------------------------------");
  }
}

main().catch(err => {
  console.error(err);
}).finally(() => {
  prisma.$disconnect();
});
