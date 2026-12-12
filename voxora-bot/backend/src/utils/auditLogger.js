const fs = require('fs');
const path = require('path');

const logDir = path.join(__dirname, '../data');

// Helper to ensure directory exists
function ensureDirExists() {
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }
}

function getAuditLogsPath(agentId) {
  return path.join(logDir, `audit_logs_${agentId}.json`);
}

function getAuditLogs(agentId) {
  ensureDirExists();
  const filePath = getAuditLogsPath(agentId);
  if (!fs.existsSync(filePath)) {
    return [];
  }
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch (e) {
    return [];
  }
}

function writeAuditLogs(agentId, logs) {
  ensureDirExists();
  const filePath = getAuditLogsPath(agentId);
  fs.writeFileSync(filePath, JSON.stringify(logs, null, 2), 'utf8');
}

function logFlowChanges(agentId, userEmail, oldNodes, newNodes) {
  // Normalize parameters to arrays
  const oldArr = Array.isArray(oldNodes) ? oldNodes : [];
  const newArr = Array.isArray(newNodes) ? newNodes : [];

  const oldNodesMap = new Map(oldArr.map(n => [n.id, n]));
  const newNodesMap = new Map(newArr.map(n => [n.id, n]));

  const auditEntries = [];
  const timestamp = new Date().toLocaleString();
  const user = userEmail || 'admin@livepos.com';

  // 1. Check for Added Nodes
  for (const [id, newNode] of newNodesMap.entries()) {
    if (!oldNodesMap.has(id)) {
      const label = newNode.data?.label || newNode.type || 'Unnamed Node';
      auditEntries.push({
        id: `audit-add-${id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp,
        user,
        action: `Added node "${label}"`,
        details: `Created a new ${newNode.type || 'standard'} node labeled "${label}" on the canvas.`
      });
    }
  }

  // 2. Check for Deleted Nodes
  for (const [id, oldNode] of oldNodesMap.entries()) {
    if (!newNodesMap.has(id)) {
      const label = oldNode.data?.label || oldNode.type || 'Unnamed Node';
      auditEntries.push({
        id: `audit-delete-${id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp,
        user,
        action: `Deleted node "${label}"`,
        details: `Removed the node labeled "${label}" (type: ${oldNode.type || 'standard'}) from the canvas.`
      });
    }
  }

  // 3. Check for Modified Nodes
  for (const [id, newNode] of newNodesMap.entries()) {
    const oldNode = oldNodesMap.get(id);
    if (!oldNode) continue; // Already handled in Added

    const oldData = oldNode.data || {};
    const newData = newNode.data || {};

    const changes = [];

    // Compare fields
    if (newData.label !== oldData.label) {
      changes.push(`renamed from "${oldData.label || ''}" to "${newData.label || ''}"`);
    }
    if (newData.promptText !== oldData.promptText) {
      changes.push(`updated prompt text to "${newData.promptText || ''}"`);
    }
    if (newData.isStatic !== oldData.isStatic) {
      changes.push(`set static mode to ${newData.isStatic}`);
    }
    if (newData.globalNode !== oldData.globalNode) {
      changes.push(`set global node scope to ${newData.globalNode}`);
    }
    if (newData.useAI !== oldData.useAI) {
      changes.push(`set Use AI to ${newData.useAI}`);
    }
    if (newData.assignedVariable !== oldData.assignedVariable) {
      changes.push(`changed assigned variable to "${newData.assignedVariable || 'none'}"`);
    }
    if (newData.actionType !== oldData.actionType) {
      changes.push(`changed action type to "${newData.actionType || ''}"`);
    }
    if (newData.webhookUrl !== oldData.webhookUrl) {
      changes.push(`updated webhook URL to "${newData.webhookUrl || ''}"`);
    }
    if (newData.webhookMethod !== oldData.webhookMethod) {
      changes.push(`updated HTTP method to "${newData.webhookMethod || ''}"`);
    }
    if (newData.saveResponseVariable !== oldData.saveResponseVariable) {
      changes.push(`set response variable to "${newData.saveResponseVariable || 'none'}"`);
    }
    if (newData.milestoneType !== oldData.milestoneType) {
      changes.push(`set milestone type to "${newData.milestoneType || ''}"`);
    }
    if (newData.goalName !== oldData.goalName) {
      changes.push(`set goal name to "${newData.goalName || ''}"`);
    }
    if (newData.commentText !== oldData.commentText) {
      changes.push(`updated comment text`);
    }
    if (newData.targetFlowId !== oldData.targetFlowId) {
      changes.push(`changed redirect target ID to "${newData.targetFlowId || ''}"`);
    }

    if (changes.length > 0) {
      const nodeLabel = newData.label || oldData.label || newNode.type || 'Unnamed Node';
      auditEntries.push({
        id: `audit-mod-${id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp,
        user,
        action: `Configured node "${nodeLabel}"`,
        details: `Modified node settings: ${changes.join(', ')}.`
      });
    }
  }

  if (auditEntries.length > 0) {
    const existing = getAuditLogs(agentId);
    // Add new entries at the beginning (chronological descending order)
    const updated = [...auditEntries, ...existing];
    // Cap at 100 entries to prevent files blowing up
    writeAuditLogs(agentId, updated.slice(0, 100));
  }
}

function logGenericAudit(agentId, userEmail, action, details) {
  const existing = getAuditLogs(agentId);
  const newEntry = {
    id: `audit-generic-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toLocaleString(),
    user: userEmail || 'admin@livepos.com',
    action,
    details
  };
  const updated = [newEntry, ...existing];
  writeAuditLogs(agentId, updated.slice(0, 100));
}

function logFixedFlowChanges(agentId, userEmail, flowName, oldSteps, newSteps) {
  const oldArr = Array.isArray(oldSteps) ? oldSteps : [];
  const newArr = Array.isArray(newSteps) ? newSteps : [];

  const oldStepsMap = new Map(oldArr.map(s => [s.id, s]));
  const newStepsMap = new Map(newArr.map(s => [s.id, s]));

  const auditEntries = [];
  const timestamp = new Date().toLocaleString();
  const user = userEmail || 'admin@livepos.com';

  for (const [id, newStep] of newStepsMap.entries()) {
    if (!oldStepsMap.has(id)) {
      const type = newStep.type || 'unknown';
      auditEntries.push({
        id: `audit-add-${id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp,
        user,
        action: `Added ${type} step`,
        details: `Created a new ${type} step on flow "${flowName}".`
      });
    }
  }

  for (const [id, oldStep] of oldStepsMap.entries()) {
    if (!newStepsMap.has(id)) {
      const type = oldStep.type || 'unknown';
      auditEntries.push({
        id: `audit-delete-${id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp,
        user,
        action: `Deleted ${type} step`,
        details: `Removed a ${type} step from flow "${flowName}".`
      });
    }
  }

  for (const [id, newStep] of newStepsMap.entries()) {
    const oldStep = oldStepsMap.get(id);
    if (!oldStep) continue;

    const oldData = oldStep.data || {};
    const newData = newStep.data || {};
    const type = newStep.type || 'unknown';

    if (JSON.stringify(oldData) !== JSON.stringify(newData)) {
      auditEntries.push({
        id: `audit-mod-${id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp,
        user,
        action: `Configured ${type} step`,
        details: `Modified step settings on flow "${flowName}".`
      });
    }
  }

  if (auditEntries.length > 0) {
    const existing = getAuditLogs(agentId);
    const updated = [...auditEntries, ...existing];
    writeAuditLogs(agentId, updated.slice(0, 100));
  }
}

module.exports = {
  getAuditLogs,
  logFlowChanges,
  logGenericAudit,
  logFixedFlowChanges
};
