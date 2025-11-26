const path = require('path');
const fs = require('fs');
const admin = require('firebase-admin');

const {
  FIREBASE_PROJECT_ID,
  FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY,
  FIREBASE_DATABASE_URL,
} = process.env;

function loadServiceAccountFromEnv() {
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
    return null;
  }
  return {
    projectId: FIREBASE_PROJECT_ID,
    clientEmail: FIREBASE_CLIENT_EMAIL,
    privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  };
}

function loadServiceAccountFromFile() {
  const serviceAccountPath = path.resolve(__dirname, '../serviceAccountKey.json');
  if (!fs.existsSync(serviceAccountPath)) {
    return null;
  }
  // eslint-disable-next-line import/no-dynamic-require, global-require
  const serviceAccount = require(serviceAccountPath);
  return {
    projectId: serviceAccount.project_id,
    clientEmail: serviceAccount.client_email,
    privateKey: serviceAccount.private_key,
    databaseURL: serviceAccount.database_url,
  };
}

const serviceAccount =
  loadServiceAccountFromEnv() || loadServiceAccountFromFile();

if (!admin.apps.length) {
  if (!serviceAccount) {
    throw new Error(
      'Missing Firebase credentials. Provide env vars or serviceAccountKey.json.',
    );
  }

  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: serviceAccount.projectId,
      clientEmail: serviceAccount.clientEmail,
      privateKey: serviceAccount.privateKey,
    }),
    databaseURL: FIREBASE_DATABASE_URL || serviceAccount.databaseURL,
  });
}

const firestore = admin.firestore();

module.exports = {
  firestore,
  admin,
};

