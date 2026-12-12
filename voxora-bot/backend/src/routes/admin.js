const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const authenticateToken = require('../middleware/authMiddleware');
const qdrantService = require('../services/qdrantService');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const otplib = require('otplib');
const QRCode = require('qrcode');

const isSuperAdmin = async (req, res, next) => {
    try {
        if (!req.user || !req.user.id) {
            return res.status(401).json({ error: 'Unauthorized: No session found' });
        }
        const admin = await prisma.superAdmin.findUnique({ where: { id: req.user.id } });
        if (admin) {
            req.user.role = 'SUPER_ADMIN';
            next();
        } else {
            return res.status(403).json({ error: 'Forbidden: Requires SUPER_ADMIN status' });
        }
    } catch (err) {
        console.error("Super Admin verification error:", err);
        return res.status(500).json({ error: 'Server error validating admin role' });
    }
};

// POST /api/admin/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Please provide email and password' });
        }

        const admin = await prisma.superAdmin.findUnique({ where: { email } });
        if (!admin) {
            return res.status(401).json({ error: 'Invalid credentials or missing permissions' });
        }

        const isMatch = await bcrypt.compare(password, admin.passwordHash);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid credentials or missing permissions' });
        }

        // If 2FA is not set up yet
        if (!admin.twoFactorSecret) {
            const secret = otplib.generateSecret();
            const otpauth = otplib.generateURI({
                secret,
                label: admin.email,
                issuer: 'Voxora SuperAdmin'
            });
            const qrCodeUrl = await QRCode.toDataURL(otpauth);
            return res.json({
                success: true,
                require2FA: true,
                setupRequired: true,
                qrCodeUrl,
                secret,
                email: admin.email
            });
        }

        // If 2FA is already setup
        return res.json({
            success: true,
            require2FA: true,
            setupRequired: false,
            email: admin.email
        });
    } catch (err) {
        console.error("Super Admin Login Error:", err);
        return res.status(500).json({ error: 'Server error during login' });
    }
});

// POST /api/admin/verify-otp
router.post('/verify-otp', async (req, res) => {
    try {
        const { email, password, otp, secret } = req.body;
        if (!email || !otp || !password) {
            return res.status(400).json({ error: 'Please provide email, password, and OTP code' });
        }

        const admin = await prisma.superAdmin.findUnique({ where: { email } });
        if (!admin) {
            return res.status(404).json({ error: 'Super Admin account not found' });
        }

        const validPass = await bcrypt.compare(password, admin.passwordHash || admin.password);
        if (!validPass) {
            return res.status(401).json({ error: 'Invalid password' });
        }

        const activeSecret = admin.twoFactorSecret || secret;
        if (!activeSecret) {
            return res.status(400).json({ error: '2FA setup secret is missing' });
        }

        const verifyResult = await otplib.verify({ token: otp, secret: activeSecret });
        const isValid = !!verifyResult?.valid;
        if (!isValid) {
            return res.status(401).json({ error: 'Invalid 2FA verification code' });
        }

        // Save secret if first-time setup
        if (!admin.twoFactorSecret && secret) {
            await prisma.superAdmin.update({
                where: { id: admin.id },
                data: { twoFactorSecret: secret }
            });
            console.log(`🔒 Google Authenticator 2FA setup completed for SuperAdmin: ${admin.email}`);
        }

        // Generate SuperAdmin JWT
        const token = jwt.sign(
            { id: admin.id, email: admin.email, role: 'SUPER_ADMIN' },
            process.env.JWT_SECRET || 'super_secret_livepos_key_for_sumit_2026',
            { expiresIn: '12h' }
        );

        res.json({
            success: true,
            token,
            user: { email: admin.email, name: admin.firstName }
        });
    } catch (err) {
        console.error("Super Admin 2FA Verify Error:", err);
        return res.status(500).json({ error: 'Server error during 2FA verification' });
    }
});

// GET /api/admin/dashboard
router.get('/dashboard', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        const totalUsers = await prisma.user.count();
        const activeSubscriptions = await prisma.user.count({
            where: { isSubscribed: true }
        });
        const totalAgentsBuilt = await prisma.agent.count();
        
        // Fetch tenants with nested agents
        const tenants = await prisma.user.findMany({
            select: {
                id: true,
                firstName: true,
                lastName: true,
                businessName: true,
                email: true,
                planType: true,
                isSubscribed: true,
                role: true,
                approvedByAdmin: true,
                mobileNumber: true,
                category: true,
                country: true,

                is2faEnabled: true,
                twoFactorSecret: true,
                createdAt: true,
                walletBalance: true,
                customChatSessionRate: true,
                customVoiceCallRatePerMinute: true,
                assignedSessions: {
                    select: { id: true }
                },
                agents: {
                    select: {
                        id: true,
                        name: true,
                        createdAt: true,
                        status: true,
                        chatSessions: {
                            select: { id: true }
                        },
                        knowledge: {
                            select: {
                                id: true,
                                name: true,
                                type: true,
                                size: true,
                                createdAt: true
                            }
                        }
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        });

        // Format tenants for the frontend
        const formattedTenants = tenants.map(t => {
            const kbList = [];
            let sessionCount = (t.assignedSessions ? t.assignedSessions.length : 0);
            
            t.agents.forEach(agent => {
                if (agent.chatSessions) {
                    sessionCount += agent.chatSessions.length;
                }
                if (agent.knowledge) {
                    agent.knowledge.forEach(kb => {
                        kbList.push({
                            id: kb.id,
                            source: kb.name,
                            type: kb.type,
                            chunks: kb.size || '0',
                            updatedAt: kb.createdAt
                        });
                    });
                }
            });

            return {
                id: t.id,
                name: `${t.firstName} ${t.lastName || ''}`.trim(),
                business: t.businessName || 'N/A',
                email: t.email,
                plan: t.planType || (t.isSubscribed ? 'Premium' : 'Free'),
                walletBalance: t.walletBalance || 0,
                totalSessionsUsed: sessionCount,
                agents: t.agents.length,
                agentsList: t.agents.map(a => ({
                    id: a.id,
                    name: a.name,
                    createdAt: a.createdAt,
                    status: a.status
                })),
                kbCount: kbList.length,
                kbList: kbList,
                status: t.isSubscribed ? 'Active' : 'Trial',
                role: t.role,
                approved: t.approvedByAdmin,
                mobileNumber: t.mobileNumber,
                category: t.category,
                country: t.country,

                is2faEnabled: t.is2faEnabled,
                is2faSetup: !!t.twoFactorSecret,
                customChatSessionRate: t.customChatSessionRate,
                customVoiceCallRatePerMinute: t.customVoiceCallRatePerMinute,
                createdAt: t.createdAt
            };
        });

        res.json({
            totalUsers,
            activeSubscriptions,
            totalAgentsBuilt,
            tenants: formattedTenants
        });
    } catch (err) {
        console.error("Super Admin Dashboard Error:", err);
        return res.status(500).json({ error: 'Server error fetching admin dashboard data' });
    }
});

// PUT /api/admin/tenants/:id/toggle-approve
router.put('/tenants/:id/toggle-approve', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        const tenantId = req.params.id;
        const tenant = await prisma.user.findUnique({ where: { id: tenantId } });
        if (!tenant) {
            return res.status(404).json({ error: 'Tenant not found' });
        }

         const updated = await prisma.user.update({
            where: { id: tenantId },
            data: { 
                approvedByAdmin: !tenant.approvedByAdmin
            }
        });

        res.json({ success: true, approved: updated.approvedByAdmin, message: `Tenant approval status updated.` });
    } catch (err) {
        console.error("Error toggling tenant approval:", err);
        return res.status(500).json({ error: 'Server error toggling tenant approval' });
    }
});

// PUT /api/admin/tenants/:id
router.put('/tenants/:id', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        const tenantId = req.params.id;
        const { firstName, lastName, businessName, email, planType, approved, is2faEnabled } = req.body;

        const updated = await prisma.user.update({
            where: { id: tenantId },
            data: {
                firstName,
                lastName,
                businessName,
                email,
                planType,
                approvedByAdmin: approved,
                is2faEnabled: is2faEnabled !== undefined ? is2faEnabled : undefined
            }
        });

        res.json({ success: true, tenant: updated, message: 'Tenant updated successfully' });
    } catch (err) {
        console.error("Error updating tenant details:", err);
        return res.status(500).json({ error: 'Server error updating tenant' });
    }
});

// POST /api/admin/tenants/:id/reset-2fa
router.post('/tenants/:id/reset-2fa', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        const tenantId = req.params.id;
        const updated = await prisma.user.update({
            where: { id: tenantId },
            data: {
                twoFactorSecret: null
            }
        });
        res.json({ success: true, message: '2FA reset successfully. The user will be prompted to set up 2FA again on their next login.' });
    } catch (err) {
        console.error("Error resetting 2FA:", err);
        return res.status(500).json({ error: 'Server error resetting 2FA' });
    }
});

// DELETE /api/admin/tenants/:id
router.delete('/tenants/:id', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        const userId = req.params.id;
        
        // Delete all agents and workspaces associated with this user
        const workspaces = await prisma.workspace.findMany({ where: { ownerId: userId } });
        const workspaceIds = workspaces.map(w => w.id);

        if (workspaceIds.length > 0) {
            await prisma.agent.deleteMany({
                where: { workspaceId: { in: workspaceIds } }
            });
            await prisma.workspace.deleteMany({
                where: { id: { in: workspaceIds } }
            });
        }

        await prisma.user.delete({ where: { id: userId } });

        res.json({ success: true, message: 'Tenant and associated workspaces/agents deleted successfully' });
    } catch (err) {
        console.error("Error deleting tenant:", err);
        return res.status(500).json({ error: 'Server error deleting tenant' });
    }
});

// PUT /api/admin/agents/:id/status
router.put('/agents/:id/status', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        const agentId = req.params.id;
        const { status } = req.body;

        if (!status) {
            return res.status(400).json({ error: 'Status is required' });
        }

        const updatedAgent = await prisma.agent.update({
            where: { id: agentId },
            data: { status }
        });

        res.json({ success: true, agent: updatedAgent, message: 'Agent status updated successfully' });
    } catch (err) {
        console.error("Error updating agent status:", err);
        return res.status(500).json({ error: 'Server error updating agent status' });
    }
});

// GET /api/admin/infrastructure/stats
router.get('/infrastructure/stats', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);

        // 1. Fetch real DB aggregates for today
        const llmAggToday = await prisma.llmLog.aggregate({
            where: { createdAt: { gte: startOfToday } },
            _sum: { totalTokens: true, cost: true, promptTokens: true, completionTokens: true }
        });
        
        // Fetch yesterday's cost for comparison
        const llmAggYesterday = await prisma.llmLog.aggregate({
            where: { createdAt: { gte: startOfYesterday, lt: startOfToday } },
            _sum: { cost: true }
        });

        const voiceAggToday = await prisma.voiceLog.aggregate({
            where: { createdAt: { gte: startOfToday } },
            _sum: { characters: true, seconds: true, cost: true }
        });

        const dbTotalTokens = llmAggToday._sum.totalTokens || 0;
        const dbLlmCost = llmAggToday._sum.cost || 0.0;
        const dbLlmCostYesterday = llmAggYesterday._sum.cost || 0.0;
        const dbTtsChars = voiceAggToday._sum.characters || 0;
        const dbSttSecs = voiceAggToday._sum.seconds || 0.0;
        const dbVoiceCost = voiceAggToday._sum.cost || 0.0;

        // 2. Fetch Tenants and their agent logs
        const tenants = await prisma.user.findMany({
            select: {
                id: true,
                firstName: true,
                lastName: true,
                businessName: true,
                email: true,
                agents: {
                    select: {
                        id: true,
                        name: true,
                        framework: true
                    }
                }
            }
        });

        // Group usage by tenant and agent
        const tenantLlmUsage = [];
        const tenantVoiceUsage = [];

        for (const tenant of tenants) {
            const agentIds = tenant.agents.map(a => a.id);
            
            // Get LLM usage for this tenant's agents (Historical)
            const tenantLlmLogs = await prisma.llmLog.groupBy({
                by: ['agentId', 'model', 'provider'],
                where: { agentId: { in: agentIds } },
                _sum: {
                    promptTokens: true,
                    completionTokens: true,
                    totalTokens: true,
                    cost: true
                }
            });

            // Get LLM usage for this tenant's agents (Today)
            const tenantLlmLogsToday = await prisma.llmLog.groupBy({
                by: ['agentId', 'model', 'provider'],
                where: { 
                    agentId: { in: agentIds },
                    createdAt: { gte: startOfToday }
                },
                _sum: {
                    promptTokens: true,
                    completionTokens: true,
                    totalTokens: true,
                    cost: true
                }
            });

            // Get Voice usage for this tenant's agents
            const tenantVoiceLogs = await prisma.voiceLog.groupBy({
                by: ['agentId', 'type', 'provider'],
                where: { agentId: { in: agentIds } },
                _sum: {
                    characters: true,
                    seconds: true,
                    cost: true
                }
            });

            const tenantName = `${tenant.firstName} ${tenant.lastName || ''}`.trim();
            const businessName = tenant.businessName || 'N/A';

            // LLM Mapping
            tenant.agents.forEach(agent => {
                const logs = tenantLlmLogs.filter(l => l.agentId === agent.id);
                if (logs.length > 0) {
                    logs.forEach(log => {
                        const todayLog = tenantLlmLogsToday.find(tLog => 
                            tLog.agentId === agent.id && 
                            tLog.model === log.model && 
                            tLog.provider === log.provider
                        );
                        tenantLlmUsage.push({
                            tenantId: tenant.id,
                            tenantName,
                            businessName,
                            agentId: agent.id,
                            agentName: agent.name,
                            model: log.model,
                            provider: log.provider,
                            promptTokensToday: todayLog?._sum.promptTokens || 0,
                            completionTokensToday: todayLog?._sum.completionTokens || 0,
                            totalTokensToday: todayLog?._sum.totalTokens || 0,
                            costToday: todayLog?._sum.cost || 0.0,
                            promptTokens: log._sum.promptTokens || 0,
                            completionTokens: log._sum.completionTokens || 0,
                            totalTokens: log._sum.totalTokens || 0,
                            cost: log._sum.cost || 0.0
                        });
                    });
                } else {
                    tenantLlmUsage.push({
                        tenantId: tenant.id,
                        tenantName,
                        businessName,
                        agentId: agent.id,
                        agentName: agent.name,
                        model: 'gemini-3.5-flash',
                        provider: 'groq',
                        promptTokensToday: 0,
                        completionTokensToday: 0,
                        totalTokensToday: 0,
                        costToday: 0.0,
                        promptTokens: 0,
                        completionTokens: 0,
                        totalTokens: 0,
                        cost: 0.0
                    });
                }
            });

            // Voice Mapping
            tenant.agents.forEach(agent => {
                const logs = tenantVoiceLogs.filter(l => l.agentId === agent.id);
                if (logs.length > 0) {
                    logs.forEach(log => {
                        tenantVoiceUsage.push({
                            tenantId: tenant.id,
                            tenantName,
                            businessName,
                            agentId: agent.id,
                            agentName: agent.name,
                            provider: log.provider,
                            type: log.type,
                            characters: log._sum.characters || 0,
                            seconds: log._sum.seconds || 0.0,
                            cost: log._sum.cost || 0.0
                        });
                    });
                } else {
                    tenantVoiceUsage.push({
                        tenantId: tenant.id,
                        tenantName,
                        businessName,
                        agentId: agent.id,
                        agentName: agent.name,
                        provider: 'elevenlabs',
                        type: 'tts',
                        characters: 0,
                        seconds: 0.0,
                        cost: 0.0
                    });
                }
            });
        }

        res.json({
            totalTokens: dbTotalTokens,
            llmCost: dbLlmCost,
            llmCostYesterday: dbLlmCostYesterday,
            ttsCharacters: dbTtsChars,
            sttSeconds: dbSttSecs,
            voiceCost: dbVoiceCost,
            llmUsage: tenantLlmUsage,
            voiceUsage: tenantVoiceUsage
        });

    } catch (err) {
        console.error("Error fetching infrastructure stats:", err);
        return res.status(500).json({ error: 'Server error fetching infrastructure statistics' });
    }
});

// GET /api/admin/knowledge/stats
router.get('/knowledge/stats', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        // 1. Get Qdrant specs
        const qdrantStats = await qdrantService.getCollectionStats();

        // 2. Count upload types in database
        const textSnippetCount = await prisma.agentKnowledge.count({
            where: { type: 'Text Snippet' }
        });
        const webScraperCount = await prisma.agentKnowledge.count({
            where: { type: 'Website Scraper' }
        });
        const excelUploadCount = await prisma.agentKnowledge.count({
            where: { type: 'Excel Upload' }
        });

        // 3. Compute failure rate from ScrapeLog (last 24 hours)
        const past24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const totalScrapes24h = await prisma.scrapeLog.count({
            where: { createdAt: { gte: past24Hours } }
        });
        const failedScrapes24h = await prisma.scrapeLog.count({
            where: {
                createdAt: { gte: past24Hours },
                status: 'Failed'
            }
        });
        const failureRate = totalScrapes24h > 0 ? parseFloat(((failedScrapes24h / totalScrapes24h) * 100).toFixed(1)) : 0.0;

        // 4. Fetch recent successful knowledge uploads
        const recentKnowledge = await prisma.agentKnowledge.findMany({
            take: 10,
            orderBy: { createdAt: 'desc' },
            include: {
                agent: {
                    include: {
                        workspace: {
                            include: {
                                owner: true
                            }
                        }
                    }
                }
            }
        });

        // Fetch recent failed scrape logs
        const recentFailedScrapes = await prisma.scrapeLog.findMany({
            where: { status: 'Failed' },
            take: 10,
            orderBy: { createdAt: 'desc' },
            include: {
                agent: {
                    include: {
                        workspace: {
                            include: {
                                owner: true
                            }
                        }
                    }
                }
            }
        });

        // Combine and map
        const feedItems = [];

        recentKnowledge.forEach(k => {
            const owner = k.agent?.workspace?.owner;
            const tenantName = owner ? `${owner.firstName} ${owner.lastName || ''}`.trim() : 'N/A';
            feedItems.push({
                id: k.id,
                name: k.name,
                type: k.type,
                size: k.size || 'N/A',
                tenant: tenantName,
                status: 'Success',
                errorMessage: null,
                time: k.createdAt
            });
        });

        recentFailedScrapes.forEach(s => {
            const owner = s.agent?.workspace?.owner;
            const tenantName = owner ? `${owner.firstName} ${owner.lastName || ''}`.trim() : 'N/A';
            feedItems.push({
                id: s.id,
                name: s.url,
                type: 'Website Scraper',
                size: 'N/A',
                tenant: tenantName,
                status: 'Failed',
                errorMessage: s.errorMessage,
                time: s.createdAt
            });
        });

        // Sort by time descending, limit to 10
        feedItems.sort((a, b) => new Date(b.time) - new Date(a.time));
        const finalFeed = feedItems.slice(0, 10);

        res.json({
            textSnippetCount,
            webScraperCount,
            excelUploadCount,
            vectorDbStorageMb: qdrantStats.pointsCount > 0 ? qdrantStats.vectorSizeMb : 0.0,
            totalIndexedSnippets: qdrantStats.pointsCount > 0 ? qdrantStats.pointsCount : 0,
            scrapingFailureRate: failureRate,
            recentFeed: finalFeed
        });

    } catch (err) {
        console.error("Error fetching knowledge base health statistics:", err);
        return res.status(500).json({ error: 'Server error fetching knowledge base health statistics' });
    }
});

// ⚙️ GET SESSION MANAGEMENT & RATE SETTINGS
router.get('/session-settings', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        let settings = await prisma.platformSettings.findFirst();
        if (!settings) {
            settings = await prisma.platformSettings.create({
                data: {
                    chatSessionDurationMinutes: 15,
                    chatSessionRate: 2.0,
                    voiceCallRatePerMinute: 5.0,
                    lowBalanceThreshold: 10.0
                }
            });
        }
        res.json({ success: true, settings });
    } catch (err) {
        console.error("Error fetching session settings:", err);
        return res.status(500).json({ error: 'Server error fetching session settings' });
    }
});

// ⚙️ UPDATE SESSION MANAGEMENT & RATE SETTINGS
router.put('/session-settings', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        const { chatSessionDurationMinutes, chatSessionRate, voiceCallRatePerMinute, lowBalanceThreshold } = req.body;
        
        let settings = await prisma.platformSettings.findFirst();
        if (!settings) {
            settings = await prisma.platformSettings.create({
                data: {
                    chatSessionDurationMinutes: parseInt(chatSessionDurationMinutes) || 15,
                    chatSessionRate: parseFloat(chatSessionRate) || 2.0,
                    voiceCallRatePerMinute: parseFloat(voiceCallRatePerMinute) || 5.0,
                    lowBalanceThreshold: parseFloat(lowBalanceThreshold) || 10.0
                }
            });
        } else {
            settings = await prisma.platformSettings.update({
                where: { id: settings.id },
                data: {
                    chatSessionDurationMinutes: parseInt(chatSessionDurationMinutes) || 15,
                    chatSessionRate: parseFloat(chatSessionRate) || 2.0,
                    voiceCallRatePerMinute: parseFloat(voiceCallRatePerMinute) || 5.0,
                    lowBalanceThreshold: parseFloat(lowBalanceThreshold) || 10.0
                }
            });
        }

        res.json({ success: true, message: "Session rates updated successfully.", settings });
    } catch (err) {
        console.error("Error updating session settings:", err);
        return res.status(500).json({ error: 'Server error updating session settings' });
    }
});

// 🔑 GET MASTER API KEYS
router.get('/master-keys', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        let settings = await prisma.platformSettings.findFirst();
        if (!settings) {
            settings = await prisma.platformSettings.create({ data: {} });
        }
        res.json({
            success: true,
            geminiApiKey: settings.geminiApiKey || "",
            sarvamApiKey: settings.sarvamApiKey || ""
        });
    } catch (err) {
        console.error("Error fetching master keys:", err);
        return res.status(500).json({ error: 'Server error fetching master keys' });
    }
});

// 🔑 UPDATE MASTER API KEYS
router.put('/master-keys', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        const { geminiApiKey, sarvamApiKey } = req.body;
        
        let settings = await prisma.platformSettings.findFirst();
        if (!settings) {
            settings = await prisma.platformSettings.create({
                data: {
                    geminiApiKey: geminiApiKey || null,
                    sarvamApiKey: sarvamApiKey || null
                }
            });
        } else {
            settings = await prisma.platformSettings.update({
                where: { id: settings.id },
                data: {
                    geminiApiKey: geminiApiKey || null,
                    sarvamApiKey: sarvamApiKey || null
                }
            });
        }

        res.json({ success: true, message: "Master API keys updated successfully." });
    } catch (err) {
        console.error("Error updating master keys:", err);
        return res.status(500).json({ error: 'Server error updating master keys' });
    }
});

// 💰 SUPER ADMIN UPDATE CUSTOM TENANT PRICING OVERRIDES
router.put('/tenants/:id/pricing', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        const tenantId = req.params.id;
        const { customChatSessionRate, customVoiceCallRatePerMinute } = req.body;

        const tenant = await prisma.user.findUnique({ where: { id: tenantId } });
        if (!tenant) {
            return res.status(404).json({ error: 'Tenant not found.' });
        }

        const chatRate = customChatSessionRate === null || customChatSessionRate === '' ? null : parseFloat(customChatSessionRate);
        const voiceRate = customVoiceCallRatePerMinute === null || customVoiceCallRatePerMinute === '' ? null : parseFloat(customVoiceCallRatePerMinute);

        const updatedTenant = await prisma.user.update({
            where: { id: tenantId },
            data: {
                customChatSessionRate: chatRate,
                customVoiceCallRatePerMinute: voiceRate
            }
        });

        res.json({
            success: true,
            message: "Tenant pricing overrides updated successfully.",
            tenant: {
                id: updatedTenant.id,
                customChatSessionRate: updatedTenant.customChatSessionRate,
                customVoiceCallRatePerMinute: updatedTenant.customVoiceCallRatePerMinute
            }
        });
    } catch (err) {
        console.error("Error updating tenant pricing:", err);
        return res.status(500).json({ error: 'Server error updating tenant pricing.' });
    }
});

// 📂 SUPER ADMIN DOWNLOAD TENANT USAGE REPORT (CSV)
router.get('/tenants/:id/usage-report', authenticateToken, isSuperAdmin, async (req, res) => {
    try {
        const tenantId = req.params.id;
        const tenant = await prisma.user.findUnique({ where: { id: tenantId } });
        if (!tenant) {
            return res.status(404).json({ error: 'Tenant not found.' });
        }

        const transactions = await prisma.walletTransaction.findMany({
            where: { userId: tenantId },
            orderBy: { createdAt: 'desc' }
        });

        let csv = "Date,Transaction ID,Type,Amount (INR),Balance After (INR),Description\n";
        for (const t of transactions) {
            const dateStr = new Date(t.createdAt).toISOString().replace(/T/, ' ').replace(/\..+/, '');
            const descEscaped = (t.description || '').replace(/"/g, '""');
            csv += `"${dateStr}","${t.id}","${t.type}",${t.amount},${t.balanceAfter},"${descEscaped}"\n`;
        }

        const filename = `tenant_${tenant.email.split('@')[0]}_usage_report.csv`;
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        return res.status(200).send(csv);
    } catch (err) {
        console.error("Error generating usage report:", err);
        return res.status(500).json({ error: 'Server error generating usage report.' });
    }
});

module.exports = router;

