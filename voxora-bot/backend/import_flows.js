const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const fs = require('fs');
const path = require('path');

async function importFlows() {
    try {
        console.log("=== IMPORTING/RESTORING AGENT FLOWS ===");
        
        const backupPath = path.join(__dirname, 'flows_backup.json');
        if (!fs.existsSync(backupPath)) {
            console.error(`❌ Backup file not found at: ${backupPath}`);
            return;
        }

        const backupData = JSON.parse(fs.readFileSync(backupPath, 'utf-8'));
        console.log(`Found ${backupData.length} flows to restore.`);

        // Find or create a fallback user in case database is empty
        let fallbackUser = await prisma.user.findFirst();
        if (!fallbackUser) {
            console.log("⚠️ No users found in database. Creating a default admin user...");
            fallbackUser = await prisma.user.create({
                data: {
                    email: "admin@livepos.com",
                    passwordHash: "$2b$10$abcdefghijklmnopqrstuv", // dummy hash
                    firstName: "Admin",
                    lastName: "User",
                    country: "India"
                }
            });
            console.log(`✅ Default admin user created (ID: ${fallbackUser.id})`);
        }

        // Find or create a fallback workspace in case database is empty
        let fallbackWorkspace = await prisma.workspace.findFirst();
        if (!fallbackWorkspace) {
            console.log("⚠️ No workspaces found in database. Creating a default workspace...");
            fallbackWorkspace = await prisma.workspace.create({
                data: {
                    name: "Default Workspace",
                    planType: "free",
                    timezone: "UTC",
                    ownerId: fallbackUser.id
                }
            });
            console.log(`✅ Default workspace created (ID: ${fallbackWorkspace.id})`);
        }

        for (const item of backupData) {
            console.log(`\nRestoring variant "${item.variantName}" for agent "${item.agentName}"...`);

            // 1. Find the agent by name
            let agent = await prisma.agent.findFirst({
                where: { name: item.agentName }
            });

            // If the database was reset and the agent is missing, recreate it
            if (!agent) {
                console.log(`⚠️ Agent "${item.agentName}" not found. Recreating it...`);
                agent = await prisma.agent.create({
                    data: {
                        name: item.agentName,
                        framework: item.agentFramework || "agenticflow",
                        status: "active",
                        workspaceId: fallbackWorkspace.id,
                        createdById: fallbackUser.id
                    }
                });
            }

            // Pre-seed referenced Agent Pools to satisfy foreign key constraints
            if (Array.isArray(item.nodes)) {
                for (const node of item.nodes) {
                    if (node.type === 'apiNode' && (node.data?.actionType === 'Agent' || node.data?.actionType === 'Transfer') && node.data?.targetPoolId) {
                        const poolId = node.data.targetPoolId;
                        const existingPool = await prisma.agentPool.findUnique({
                            where: { id: poolId }
                        });
                        if (!existingPool) {
                            const poolName = node.data.label || `Support Pool-${poolId.slice(0, 8)}`;
                            const conflictingPool = await prisma.agentPool.findFirst({
                                where: {
                                    agentId: agent.id,
                                    name: poolName
                                }
                            });
                            if (conflictingPool) {
                                console.log(`⚠️ Conflicting Agent Pool found with name "${poolName}" (ID: ${conflictingPool.id}). Deleting it to recreate with ID "${poolId}"...`);
                                await prisma.agentPool.delete({
                                    where: { id: conflictingPool.id }
                                });
                            }

                            console.log(`⚠️ Creating referenced Agent Pool "${poolName}" (ID: ${poolId}) for Agent "${agent.name}"...`);
                            await prisma.agentPool.create({
                                data: {
                                    id: poolId,
                                    agentId: agent.id,
                                    name: poolName
                                }
                            });
                            console.log(`✅ Created referenced Agent Pool.`);
                        }
                    }
                }
            }

            // 2. Check if a flow with this variant name or ID already exists for this agent
            let existingFlow = null;
            if (item.id) {
                existingFlow = await prisma.agentFlow.findUnique({
                    where: { id: item.id }
                });
            }
            if (!existingFlow) {
                existingFlow = await prisma.agentFlow.findFirst({
                    where: {
                        agentId: agent.id,
                        variantName: item.variantName
                    }
                });
            }

            if (existingFlow) {
                if (item.id && existingFlow.id !== item.id) {
                    // ID mismatch: delete and recreate with correct ID to keep redirect nodes working
                    await prisma.agentFlow.delete({ where: { id: existingFlow.id } });
                    await prisma.agentFlow.create({
                        data: {
                            id: item.id,
                            agentId: agent.id,
                            variantName: item.variantName,
                            nodes: JSON.stringify(item.nodes),
                            edges: JSON.stringify(item.edges),
                            version: item.version || 1
                        }
                    });
                    console.log(`✅ Recreated flow variant to match backup ID.`);
                } else {
                    // Update the existing flow
                    await prisma.agentFlow.update({
                        where: { id: existingFlow.id },
                        data: {
                            nodes: JSON.stringify(item.nodes),
                            edges: JSON.stringify(item.edges),
                            version: item.version || 1
                        }
                    });
                    console.log(`✅ Updated existing flow variant in database.`);
                }
            } else {
                // Create a new flow record
                const createData = {
                    agentId: agent.id,
                    variantName: item.variantName,
                    nodes: JSON.stringify(item.nodes),
                    edges: JSON.stringify(item.edges),
                    version: item.version || 1
                };
                if (item.id) {
                    createData.id = item.id;
                }
                await prisma.agentFlow.create({
                    data: createData
                });
                console.log(`✅ Created new flow variant in database.`);
            }
        }

        console.log("\n=== RESTORE COMPLETED SUCCESSFULLY ===");
    } catch (e) {
        console.error("❌ Import failed:", e);
    } finally {
        await prisma.$disconnect();
    }
}

importFlows();
