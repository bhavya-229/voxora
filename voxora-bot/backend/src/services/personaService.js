const prisma = require('../lib/prisma');

/**
 * Get all personas for a user
 * @param {string} userId 
 */
async function getPersonasForUser(userId) {
  return prisma.persona.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });
}

/**
 * Get a single persona by id and userId
 * @param {string} id 
 * @param {string} userId 
 */
async function getPersona(id, userId) {
  return prisma.persona.findFirst({
    where: { id, userId },
  });
}

/**
 * Create a new persona
 * @param {string} userId 
 * @param {object} data 
 */
async function createPersona(userId, data) {
  const { name, description, voiceId, voiceSettings, voiceProvider } = data;
  return prisma.persona.create({
    data: {
      userId,
      name,
      description,
      voiceId,
      voiceSettings: voiceSettings || {},
      voiceProvider: voiceProvider || "elevenlabs"
    },
  });
}

/**
 * Update a persona
 * @param {string} id 
 * @param {string} userId 
 * @param {object} data 
 */
async function updatePersona(id, userId, data) {
  const { name, description, voiceId, voiceSettings, voiceProvider } = data;
  
  // Find first to verify ownership
  const existing = await prisma.persona.findFirst({
    where: { id, userId },
  });
  if (!existing) {
    throw new Error('Persona not found or unauthorized');
  }

  return prisma.persona.update({
    where: { id },
    data: {
      name: name !== undefined ? name : existing.name,
      description: description !== undefined ? description : existing.description,
      voiceId: voiceId !== undefined ? voiceId : existing.voiceId,
      voiceSettings: voiceSettings !== undefined ? voiceSettings : existing.voiceSettings,
      voiceProvider: voiceProvider !== undefined ? voiceProvider : existing.voiceProvider
    },
  });
}

/**
 * Delete a persona
 * @param {string} id 
 * @param {string} userId 
 */
async function deletePersona(id, userId) {
  const existing = await prisma.persona.findFirst({
    where: { id, userId },
  });
  if (!existing) {
    throw new Error('Persona not found or unauthorized');
  }

  return prisma.persona.delete({
    where: { id },
  });
}

module.exports = {
  getPersonasForUser,
  getPersona,
  createPersona,
  updatePersona,
  deletePersona,
};
