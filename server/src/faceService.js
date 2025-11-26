const { firestore, admin } = require('./firebase');

const COLLECTION = 'faceTemplates';

function normalizeEmbedding(embedding) {
  const norm = Math.sqrt(embedding.reduce((sum, value) => sum + value * value, 0));
  if (!norm) return embedding;
  return embedding.map((value) => Number((value / norm).toFixed(6)));
}

function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
  }
  return Number(dot.toFixed(6));
}

async function saveFaceTemplate(userId, embedding, metadata = {}) {
  const normalizedEmbedding = normalizeEmbedding(embedding);
  const docRef = firestore.collection(COLLECTION).doc(userId);
  const timestamp = admin.firestore.FieldValue.serverTimestamp();
  const docSnapshot = await docRef.get();
  const payload = {
    embedding: normalizedEmbedding,
    metadata,
    updatedAt: timestamp,
  };
  if (!docSnapshot.exists) {
    payload.createdAt = timestamp;
  }
  await docRef.set(payload, { merge: true });
  return { ...payload, updatedAt: new Date().toISOString() };
}

async function getFaceTemplate(userId) {
  const snapshot = await firestore.collection(COLLECTION).doc(userId).get();
  if (!snapshot.exists) return null;
  return snapshot.data();
}

async function deleteFaceTemplate(userId) {
  await firestore.collection(COLLECTION).doc(userId).delete();
}

module.exports = {
  normalizeEmbedding,
  cosineSimilarity,
  saveFaceTemplate,
  getFaceTemplate,
  deleteFaceTemplate,
};

