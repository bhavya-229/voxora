const { QdrantClient } = require('@qdrant/js-client-rest');
const crypto = require('crypto');

// Initialize Qdrant Client (Uses QDRANT_URL and QDRANT_API_KEY from .env)
// If not provided, defaults to local Qdrant for development safety, 
// but user requested Cloud so they should provide env vars.
const qdrantClient = new QdrantClient({
  url: process.env.QDRANT_URL || 'http://localhost:6333',
  apiKey: process.env.QDRANT_API_KEY || ''
});

const COLLECTION_NAME = 'agent_knowledge_base';
const VECTOR_SIZE = parseInt(process.env.EMBEDDING_DIM || '768', 10);
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_URL = `${OLLAMA_BASE_URL}/api/embeddings`;
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || (process.env.HUGGINGFACE_API_KEY ? 'sentence-transformers/all-mpnet-base-v2' : 'nomic-embed-text');

let collectionEnsured = false;

async function ensureCollection() {
  if (collectionEnsured) return;
  try {
    const collections = await qdrantClient.getCollections();
    const exists = collections.collections.some(c => c.name === COLLECTION_NAME);
    if (!exists) {
      console.log(`[Qdrant] Creating collection: ${COLLECTION_NAME}`);
      await qdrantClient.createCollection(COLLECTION_NAME, {
        vectors: { size: VECTOR_SIZE, distance: 'Cosine' },
        quantization_config: {
          scalar: {
            type: 'int8',
            always_ram: true
          }
        }
      });
    }
    
    // Ensure payload indices exist so filtering and deletion works!
    try {
      await qdrantClient.createPayloadIndex(COLLECTION_NAME, {
        field_name: 'resourceId',
        field_schema: 'keyword',
        wait: true
      });
      await qdrantClient.createPayloadIndex(COLLECTION_NAME, {
        field_name: 'agentId',
        field_schema: 'keyword',
        wait: true
      });
    } catch (indexError) {
      // It's fine if they already exist
    }

    collectionEnsured = true;
  } catch (error) {
    console.error('[Qdrant] Error ensuring collection:', error);
  }
}

let pipelineLib;
let extractor = null;

async function getExtractor() {
  if (!extractor) {
    if (!pipelineLib) {
      ({ pipeline: pipelineLib } = require('@xenova/transformers'));
    }
    let modelName = process.env.EMBEDDING_MODEL || 'Xenova/all-mpnet-base-v2';
    if (modelName === 'sentence-transformers/all-mpnet-base-v2') {
      modelName = 'Xenova/all-mpnet-base-v2';
    }
    console.log(`[Qdrant] Loading local embedding model: ${modelName}`);
    extractor = await pipelineLib('feature-extraction', modelName);
  }
  return extractor;
}

async function getEmbedding(text) {
  // ── 1. Local Transformers.js Embedding ──
  try {
    const extractorInstance = await getExtractor();
    const output = await extractorInstance(text, { pooling: 'mean', normalize: true });
    return Array.from(output.data);
  } catch (localError) {
    console.warn('[Qdrant] Local embedding failed, attempting Ollama fallback...', localError);
    
    // ── 2. Local-Fallback Ollama Endpoint ──
    try {
      const response = await fetch(OLLAMA_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: EMBEDDING_MODEL, prompt: text })
      });
      
      if (!response.ok) {
        throw new Error(`Ollama Embedding failed: ${response.statusText}`);
      }
      
      const data = await response.json();
      return data.embedding;
    } catch (error) {
      console.error('[Qdrant] Failed to generate embedding:', error);
      throw error;
    }
  }
}

async function upsertKnowledge(agentId, dataRows, resourceId) {
  await ensureCollection();
  
  const points = [];
  for (const row of dataRows) {
    if (!row.title || !row.content) continue;
    
    // Combine title and content for better semantic retrieval
    const textToEmbed = `Title: ${row.title}\nContent: ${row.content}`;
    const embedding = await getEmbedding(textToEmbed);
    
    if (embedding && embedding.length === VECTOR_SIZE) {
      points.push({
        id: crypto.randomUUID(),
        vector: embedding,
        payload: {
          agentId: agentId,
          resourceId: resourceId,
          title: String(row.title),
          content: String(row.content),
          timestamp: new Date().toISOString()
        }
      });
    } else {
        console.warn('[Qdrant] Skipping row due to invalid embedding size:', row.title);
    }
  }

  if (points.length > 0) {
    console.log(`[Qdrant] Upserting ${points.length} points for agent ${agentId}`);
    await qdrantClient.upsert(COLLECTION_NAME, {
      wait: true,
      points: points
    });
  }
  return points.length;
}

async function searchKnowledge(agentId, queryText, topK = 3) {
  if (!queryText) return [];
  await ensureCollection();

  try {
    const queryVector = await getEmbedding(queryText);
    if (!queryVector || queryVector.length !== VECTOR_SIZE) return [];

    const searchResults = await qdrantClient.search(COLLECTION_NAME, {
      vector: queryVector,
      limit: topK,
      filter: {
        must: [
          { key: 'agentId', match: { value: agentId } }
        ]
      }
    });

    return searchResults.map(res => ({
      score: res.score,
      title: res.payload?.title || 'Unknown',
      content: res.payload?.content || ''
    }));
  } catch (error) {
    console.error('[Qdrant] Search failed:', error);
    return [];
  }
}

async function deleteKnowledge(resourceId) {
  if (!resourceId) return;
  await ensureCollection();
  try {
    await qdrantClient.delete(COLLECTION_NAME, {
      filter: {
        must: [
          { key: 'resourceId', match: { value: resourceId } }
        ]
      }
    });
    console.log(`[Qdrant] Deleted vectors for resourceId ${resourceId}`);
  } catch (error) {
    console.error('[Qdrant] Failed to delete knowledge:', error);
    throw error;
  }
}

async function getCollectionStats() {
  await ensureCollection();
  try {
    const details = await qdrantClient.getCollection(COLLECTION_NAME);
    return {
      pointsCount: details.points_count || 0,
      status: details.status || 'green',
      vectorSizeMb: parseFloat(((VECTOR_SIZE * 4 * (details.points_count || 0)) / (1024 * 1024)).toFixed(2))
    };
  } catch (error) {
    console.error('[Qdrant] Error fetching collection details:', error);
    return { pointsCount: 0, status: 'unknown', vectorSizeMb: 0 };
  }
}

module.exports = {
  upsertKnowledge,
  searchKnowledge,
  deleteKnowledge,
  getCollectionStats
};
