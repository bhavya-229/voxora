const express = require('express');
const router = express.Router();
const multer = require('multer');
const xlsx = require('xlsx');
const qdrantService = require('../services/qdrantService');
const prisma = require('../lib/prisma');

// Use memory storage for multer since we just want to parse the file immediately
const storage = multer.memoryStorage();
const upload = multer({ storage });

router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    const { agentId } = req.body;
    
    if (!agentId) {
      return res.status(400).json({ error: 'Missing agentId parameter.' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    // Read the Excel buffer using xlsx
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // Convert to JSON. Expecting an array of objects like { title: '...', content: '...' }
    const rawData = xlsx.utils.sheet_to_json(worksheet);

    if (!rawData || rawData.length === 0) {
      return res.status(400).json({ error: 'Excel file is empty or formatted incorrectly.' });
    }

    // Map columns to standard format (handle case insensitivity)
    const processedRows = rawData.map(row => {
      // Find keys that resemble "title" and "content"
      const keys = Object.keys(row);
      const titleKey = keys.find(k => k.toLowerCase() === 'title') || keys[0];
      const contentKey = keys.find(k => k.toLowerCase() === 'content') || keys[1];

      return {
        title: row[titleKey] ? String(row[titleKey]).trim() : '',
        content: row[contentKey] ? String(row[contentKey]).trim() : ''
      };
    }).filter(row => row.title && row.content);

    if (processedRows.length === 0) {
      return res.status(400).json({ error: 'Could not find valid title and content rows in the Excel file.' });
    }

    // Track upload in PostgreSQL first to get the resource ID
    const dbRecord = await prisma.agentKnowledge.create({
      data: {
        agentId: agentId,
        name: req.file.originalname,
        type: 'Excel Upload',
        size: (req.file.size / 1024).toFixed(1) + ' KB'
      }
    });

    // Pass to Qdrant service with the new resource ID
    const rowsInserted = await qdrantService.upsertKnowledge(agentId, processedRows, dbRecord.id);

    res.json({
      message: `Successfully uploaded and embedded ${rowsInserted} knowledge items.`,
      rowsInserted: rowsInserted
    });

  } catch (error) {
    console.error('[Knowledge Upload API] Error:', error);
    return res.status(500).json({ error: 'An internal error occurred during upload processing.', details: error.message });
  }
});

router.get('/:agentId', async (req, res) => {
  try {
    const { agentId } = req.params;
    const resources = await prisma.agentKnowledge.findMany({
      where: { agentId },
      orderBy: { createdAt: 'desc' }
    });
    // Format to match frontend structure
    const formatted = resources.map(r => ({
      id: r.id,
      name: r.name,
      type: r.type,
      size: r.size,
      date: r.createdAt.toISOString().split('T')[0],
      status: r.status
    }));
    res.json(formatted);
  } catch (error) {
    console.error('[Knowledge Get API] Error:', error);
    return res.status(500).json({ error: 'Failed to fetch knowledge resources.' });
  }
});

router.delete('/:resourceId', async (req, res) => {
  try {
    const { resourceId } = req.params;

    // 1. Delete from Qdrant
    await qdrantService.deleteKnowledge(resourceId);

    // 2. Delete from PostgreSQL
    await prisma.agentKnowledge.delete({
      where: { id: resourceId }
    });

    res.json({ success: true, message: 'Resource deleted from database and vector store.' });
  } catch (error) {
    console.error('[Knowledge Delete API] Error:', error);
    return res.status(500).json({ error: 'Failed to delete knowledge resource.' });
  }
});

router.post('/text', async (req, res) => {
  try {
    const { agentId, title, content } = req.body;
    if (!agentId || !title || !content) {
      return res.status(400).json({ error: 'Missing agentId, title, or content.' });
    }

    const titleWords = title.trim().split(/\s+/).filter(Boolean).length;
    const contentWords = content.trim().split(/\s+/).filter(Boolean).length;
    if (titleWords > 10) {
      return res.status(400).json({ error: 'Snippet title cannot exceed 10 words.' });
    }
    if (contentWords > 60) {
      return res.status(400).json({ error: 'Snippet content cannot exceed 60 words.' });
    }

    const sizeText = `${Math.round(content.length / 100) / 10} KB`;
    
    const dbRecord = await prisma.agentKnowledge.create({
      data: {
        agentId: agentId,
        name: title,
        type: 'Text Snippet',
        size: sizeText
      }
    });

    const rowsInserted = await qdrantService.upsertKnowledge(agentId, [{ title, content }], dbRecord.id);

    res.json({
      message: `Successfully saved custom text snippet.`,
      rowsInserted: rowsInserted,
      resource: {
        id: dbRecord.id,
        name: dbRecord.name,
        type: dbRecord.type,
        size: dbRecord.size,
        date: dbRecord.createdAt.toISOString().split('T')[0],
        status: dbRecord.status
      }
    });

  } catch (error) {
    console.error('[Knowledge Text API] Error:', error);
    return res.status(500).json({ error: 'Failed to process custom text snippet.' });
  }
});

const cheerio = require('cheerio');
const { callGroq } = require('../services/llmService');

router.post('/scrape', async (req, res) => {
  let scrapeLog = null;
  try {
    const { agentId, url } = req.body;
    if (!agentId || !url) {
      return res.status(400).json({ error: 'Missing agentId or url.' });
    }

    // Create scrape log with temporary status "Failed" (updated to "Success" if completed)
    scrapeLog = await prisma.scrapeLog.create({
      data: {
        agentId: agentId,
        url: url,
        status: 'Failed',
        errorMessage: 'Attempting to fetch web page...'
      }
    });

    const response = await fetch(url).catch(async (err) => {
      if (scrapeLog) {
        await prisma.scrapeLog.update({
          where: { id: scrapeLog.id },
          data: { status: 'Failed', errorMessage: err.message }
        }).catch(() => {});
      }
      throw err;
    });

    if (!response.ok) {
      if (scrapeLog) {
        await prisma.scrapeLog.update({
          where: { id: scrapeLog.id },
          data: { status: 'Failed', errorMessage: `HTTP Error: ${response.status} ${response.statusText}` }
        }).catch(() => {});
      }
      return res.status(400).json({ error: `Failed to fetch URL. Status: ${response.status}` });
    }

    const html = await response.text();
    const $ = cheerio.load(html);
    
    // Remove scripts and styles
    $('script, style, nav, footer, iframe, noscript').remove();
    
    let textContent = $('body').text();
    // Clean up whitespace
    textContent = textContent.replace(/\s\s+/g, ' ').trim();
    
    if (!textContent || textContent.length < 50) {
       if (scrapeLog) {
         await prisma.scrapeLog.update({
           where: { id: scrapeLog.id },
           data: { status: 'Failed', errorMessage: 'Could not extract meaningful text from this URL.' }
         }).catch(() => {});
       }
       return res.status(400).json({ error: 'Could not extract meaningful text from this URL.' });
    }

    const dbRecord = await prisma.agentKnowledge.create({
      data: {
        agentId: agentId,
        name: url,
        type: 'Website Scraper',
        size: '1 Page'
      }
    });

    let semanticTitle = $('title').text() || url;
    
    // Generate a highly relevant semantic title using the LLM based on page content
    try {
      const sampleText = textContent.substring(0, 4000);
      const prompt = `You are an expert summarizer. Based on the following webpage text, provide a short, highly descriptive 3-8 word title that captures the core topic of the page. Only output the title, nothing else.\n\nText:\n${sampleText}`;
      const llmTitle = await callGroq([{ role: 'user', content: prompt }], { temperature: 0.2, agentId: agentId });
      if (llmTitle && llmTitle.trim().length > 0 && llmTitle.length < 100) {
        semanticTitle = llmTitle.trim().replace(/^["']|["']$/g, ''); // strip quotes
      }
    } catch (e) {
      console.error("[Knowledge Scrape] Failed to generate semantic title via LLM, falling back to HTML title:", e);
    }
    
    // Advanced overlapping chunking (Sliding Window)
    const CHUNK_SIZE = 1500;
    const OVERLAP = 300;
    const chunks = [];
    
    let i = 0;
    while (i < textContent.length) {
      chunks.push({ 
        title: semanticTitle, 
        content: textContent.substring(i, i + CHUNK_SIZE) 
      });
      i += (CHUNK_SIZE - OVERLAP);
    }

    const rowsInserted = await qdrantService.upsertKnowledge(agentId, chunks, dbRecord.id);

    // Update log status to Success
    await prisma.scrapeLog.update({
      where: { id: scrapeLog.id },
      data: { status: 'Success', errorMessage: null }
    });

    res.json({
      message: `Successfully scraped website.`,
      rowsInserted: rowsInserted,
      resource: {
        id: dbRecord.id,
        name: dbRecord.name,
        type: dbRecord.type,
        size: dbRecord.size,
        date: dbRecord.createdAt.toISOString().split('T')[0],
        status: dbRecord.status
      }
    });

  } catch (error) {
    console.error('[Knowledge Scrape API] Error:', error);
    if (scrapeLog) {
      await prisma.scrapeLog.update({
        where: { id: scrapeLog.id },
        data: { status: 'Failed', errorMessage: error.message || 'Unknown server error.' }
      }).catch(() => {});
    }
    return res.status(500).json({ error: 'Failed to scrape website.' });
  }
});


module.exports = router;
