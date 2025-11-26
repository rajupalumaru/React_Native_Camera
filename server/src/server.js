require('dotenv').config({ path: process.env.ENV_PATH || undefined });
const express = require('express');
const cors = require('cors');
const { z } = require('zod');
const {
  saveFaceTemplate,
  getFaceTemplate,
  deleteFaceTemplate,
  cosineSimilarity,
} = require('./faceService');

const PORT = process.env.PORT || 4000;
const API_KEY = process.env.API_KEY;
const SIMILARITY_THRESHOLD = Number(process.env.SIMILARITY_THRESHOLD || 0.65);

const app = express();
app.use(
  cors({
    origin: '*',
  }),
);
app.use(express.json({ limit: '2mb' }));

if (API_KEY) {
  app.use((req, res, next) => {
    if (req.headers['x-api-key'] !== API_KEY) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    return next();
  });
}

const embeddingSchema = z.array(z.number()).min(8);
const baseBodySchema = z.object({
  userId: z.string().min(3),
  embedding: embeddingSchema,
  metadata: z.record(z.any()).optional(),
});

app.post('/face/enroll', async (req, res) => {
  try {
    const payload = baseBodySchema.parse(req.body);
    await saveFaceTemplate(payload.userId, payload.embedding, payload.metadata);
    return res.json({ success: true, message: 'Enrollment saved' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('Enroll error', error);
    return res.status(500).json({ success: false, message: 'Enrollment failed' });
  }
});

app.post('/face/verify', async (req, res) => {
  try {
    const payload = baseBodySchema.parse(req.body);
    const template = await getFaceTemplate(payload.userId);
    if (!template?.embedding) {
      return res.status(404).json({ success: false, message: 'Template not found', verified: false });
    }
    const score = cosineSimilarity(template.embedding, payload.embedding);
    const verified = score >= SIMILARITY_THRESHOLD;
    return res.json({
      success: true,
      verified,
      score,
      threshold: SIMILARITY_THRESHOLD,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ success: false, message: error.message, verified: false });
    }
    console.error('Verify error', error);
    return res.status(500).json({ success: false, message: 'Verification failed', verified: false });
  }
});

app.get('/face/status/:userId', async (req, res) => {
  try {
    const template = await getFaceTemplate(req.params.userId);
    return res.json({ success: true, enrolled: Boolean(template), template });
  } catch (error) {
    console.error('Status error', error);
    return res.status(500).json({ success: false, message: 'Status check failed' });
  }
});

app.delete('/face/template/:userId', async (req, res) => {
  try {
    await deleteFaceTemplate(req.params.userId);
    return res.json({ success: true, message: 'Template deleted' });
  } catch (error) {
    console.error('Delete error', error);
    return res.status(500).json({ success: false, message: 'Deletion failed' });
  }
});

app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

app.listen(PORT, () => {
  console.log(`FaceLock server running on http://localhost:${PORT}`);
});

