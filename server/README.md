## FaceLock Node Server

Express + Firebase Admin backend that powers the FaceLock enrollment and verification APIs.

### 1. Setup
1. Create a Firebase service account with access to the Firestore database in the **facelock-live** project (same console shared at [Firebase Console](https://console.firebase.google.com/u/0/project/facelock-live/firestore/databases/-default-/data)).
2. Copy `server/env.example` to `.env` and populate the following:
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_CLIENT_EMAIL`
   - `FIREBASE_PRIVATE_KEY` (wrap in quotes; newlines as `\n`)
   - `API_KEY` (optional shared secret for clients)
3. Install dependencies:
   ```bash
   cd server
   npm install
   ```

### 2. Running
```bash
npm run dev   # uses nodemon
# or
npm start
```
The service listens on `http://localhost:4000` by default.

### 3. API
| Endpoint | Method | Body | Description |
| --- | --- | --- | --- |
| `/face/enroll` | POST | `{ userId, embedding: number[], metadata? }` | Stores normalized embedding for user |
| `/face/verify` | POST | same as enroll | Compares embedding, returns `{ verified, score, threshold }` |
| `/face/status/:userId` | GET | — | Returns enrollment state |
| `/face/template/:userId` | DELETE | — | Removes stored template |

All POST requests expect JSON. If `API_KEY` is configured, include `x-api-key` header on every request.

### 4. Similarity Threshold
Configure `SIMILARITY_THRESHOLD` to tighten/loosen acceptance (default `0.65`). Score is cosine similarity of normalized embeddings.

### 5. Deployment
- Works on Cloud Run, App Engine, or any Node host. Ensure environment variables are injected securely.
- Restrict service account permissions to Firestore + logging.
- Enable HTTPS and consider Cloud Armor / rate limiting before exposing to mobile clients.

