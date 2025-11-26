## Face Lock Implementation Guide

This document outlines how to build an Apple Face ID–style enrollment and verification flow for the existing React Native project in `App.tsx`.

### 1. Experience Overview
- **Goal**: let users enroll their face, verify it later, and land on a success screen similar to the reference image (face circle → lock screen → wallet card).
- **States**: `permission → enroll → verify → success → error/retry`.
- **Platforms**: primary iOS, optional Android (Pixel Face Unlock–style hardware fallback).

### 2. Frontend Plan (React Native)
1. **Permissions**: reuse the current `react-native-vision-camera` setup. Keep the `requestCameraPermission` helper and extend it to handle microphone if audio prompts are added.
2. **Modes/Navigation**:
   - Track `mode` in state (`'enroll' | 'verify' | 'success'`).
   - Use React Navigation or simple conditional rendering to move between screens.
3. **Camera Processing**:
   - Replace the QR `codeScanner` with a frame processor using `useFrameProcessor`.
   - Plug in a face-detection package (e.g., `@vladmandic/face-api`, `mediapipe/face-mesh`, or Apple’s `VNDetectFaceRectanglesRequest` via native module).
   - Capture several frames while the user rotates their head like the Face ID onboarding animation.
4. **Embedding Generation**:
   - Option A: run a lightweight model (MobileFaceNet via `tfjs-react-native`) on-device to produce an embedding vector.
   - Option B: capture still images and send them to the backend for processing (simpler but higher bandwidth and privacy implications).
5. **UI Components**:
   - `FaceCircle`: animated SVG circle that fills as head rotation completes (`react-native-svg` + `react-native-reanimated`).
   - `InstructionBanner`: text prompts (“Move your head slowly to complete the circle”, “Hold near reader”, etc.).
   - `SuccessCard`: gradient card plus NFC icon mimicking Apple Wallet.
   - Optional `Lottie` animation for the lock success checkmark.
6. **Networking**:
   - Use `fetch`/`axios` to POST enrollment/verification payloads to backend endpoints (see Section 3).
   - Show spinners (`ActivityIndicator`) while awaiting responses; lock the camera to avoid duplicate submissions.
7. **State Persistence**:
   - Cache `userId` and enrollment status with `AsyncStorage` or your auth store.
   - Securely store temporary tokens with `react-native-keychain` if needed.

### 2.1 Detailed Frontend Tasks
1. **Permission flow**: keep the existing `requestCameraPermission` helper but swap `codeScanner` for a `useFrameProcessor` hook dedicated to face detection.
2. **FaceCircle component**: create `src/components/FaceCircle.tsx` using `react-native-svg` to draw a circular stroke, animating progress with `react-native-reanimated` based on head-movement completion.
3. **InstructionBanner**: lightweight component that maps the current enrollment step to copy (`"Move your head slowly…"`, `"Hold near reader"`, `"Face not detected"`).
4. **SuccessCard screen**: compose gradient background, card art, and NFC icon similar to the reference image; render after verification returns true.
5. **Enrollment call**: once the on-device embedding is ready, POST `{ userId, embedding, livenessMeta }` to `/face/enroll`, show loader, and mark local state as enrolled on success.
6. **Verification call**: on subsequent unlocks, capture a fresh embedding, POST to `/face/verify`, and branch UI: success card vs retry banner; disable the camera while awaiting the response.
7. **Security**: enforce HTTPS-only endpoints, avoid persisting raw image buffers, and encrypt any cached embeddings (if absolutely necessary) with the platform secure store.

### 3. Backend Plan
1. **Service Stack**: FastAPI (Python) or Node (NestJS/Express) with GPU/CPU available for inference. Managed alternatives: AWS Rekognition, Azure Face, Face++.
2. **Embeddings**:
   - Use InsightFace, FaceNet, or AWS Rekognition to convert images into 512-d vectors.
   - Store only normalized embeddings (no raw photos) alongside user metadata in Postgres/DynamoDB.
3. **Endpoints**:
   - `POST /face/enroll`: `{ userId, embedding | image }` → validate auth → generate embedding (if needed) → persist.
   - `POST /face/verify`: `{ userId, embedding | image }` → compute similarity with stored template → return `{ verified: boolean, score }`.
   - `POST /face/delete` (optional) to comply with privacy requests.
4. **Matching Logic**:
   - Cosine similarity or Euclidean distance with configurable threshold (e.g., >= 0.55).
   - Reject if liveness score < threshold (see Section 4).
5. **Security**:
   - Require JWT or session tokens before allowing enrollment/verification.
   - Enforce TLS (HTTPS) and enable audit logging for biometric operations.
   - Encrypt embeddings at rest (KMS) and rotate keys regularly.

### 3.1 Backend Tasks (Node.js + Firebase)
1. **Tech stack**: Node.js (Express/Nest/Fastify) REST API deployed on Cloud Run/Functions. Use Firebase Authentication for user identity and Firestore for storing embeddings + metadata (`/users/{uid}/faceTemplate`).
2. **Processing options**:
   - **Managed API**: call AWS Rekognition/Face++ from Node; store only the template IDs returned. Useful if you prefer offloading ML.
   - **Self-hosted inference**: run InsightFace via a companion Python service or use TensorFlow.js/ONNX Runtime inside Node to convert uploaded images into embeddings before writing to Firestore.
3. **Endpoints**:
   - `POST /face/enroll`: verify Firebase ID token, accept embedding or image upload (use Cloud Storage signed URLs if sending images), generate/stash normalized vector in Firestore, set `enrolledAt`.
   - `POST /face/verify`: verify token, fetch stored embedding, compute cosine similarity inside Node, return `{ verified, score, threshold }`.
   - `GET /face/status`: return `{ enrolled: boolean, lastUpdated }` for client polling.
4. **Security & compliance**:
   - Use HTTPS Cloud Functions/Run with IAM or Firebase App Check.
   - Encrypt Firestore with KMS, restrict rules so only the server service account can read face templates.
   - Log user consent timestamps and provide a `DELETE /face/template` endpoint for revocation/GDPR.
5. **Operations**:
   - Add scheduled job to rotate or re-embed templates if you upgrade models.
   - Monitor similarity distributions to tune the acceptance threshold (e.g., 0.65).
   - Back up Firestore collections and ensure access logging for biometric data.

### 4. Liveness & Anti-Spoofing
- **Motion prompts**: ask users to look left/right/up to ensure 3D presence.
- **Blink detection**: check eye aspect ratio via landmarks.
- **Depth**: optional TrueDepth/infrared hardware if available; otherwise rely on multi-frame analysis.
- **Server-side**: run a liveness classifier or integrate with vendors like FaceTec, Onfido, or iProov for compliance-grade checks.

### 5. API Contract Example
```json
POST /face/verify
Authorization: Bearer <token>
{
  "userId": "12345",
  "embedding": [0.12, -0.44, ...] // 128/512 floats
}

Response:
{
  "verified": true,
  "score": 0.78,
  "threshold": 0.65
}
```

If sending images instead, use `multipart/form-data` with `image/jpeg`. Backend returns `202 Accepted` plus `verificationId` if processing asynchronously.

### 6. Suggested Folder Additions
- `src/components/FaceCircle.tsx`
- `src/components/InstructionBanner.tsx`
- `src/screens/FaceEnrollScreen.tsx`
- `src/screens/FaceVerifyScreen.tsx`
- `src/screens/FaceSuccessScreen.tsx`
- `src/services/faceAuthApi.ts`

### 7. Development Steps
1. **Prototype**: hard-code fake responses to nail UX (animations + success card).
2. **Integrate detection**: verify face bounding boxes appear and handle errors (no face, multiple faces).
3. **Implement embeddings**: choose on-device vs backend pipeline, profile performance.
4. **Hook up API**: call backend endpoints, handle 401/500 gracefully.
5. **Add liveness**: require full circle completion or blinking detection before sending data.
6. **Testing**:
   - Unit tests: reducers/hooks.
   - Integration tests: backend similarity thresholds.
   - Manual: multiple subjects, various lighting conditions.
7. **Deploy**: secure environment variables, configure CI/CD, run penetration testing for biometric data flow.

### 8. Resources
- Vision Camera Frame Processors: https://mrousavy.com/react-native-vision-camera/docs/guides/frame-processors
- TensorFlow JS RN: https://github.com/tensorflow/tfjs/tree/master/tfjs-react-native
- InsightFace docs: https://github.com/deepinsight/insightface
- Apple Human Interface Guidelines (Face ID): https://developer.apple.com/design/human-interface-guidelines/authentication

Use this guide as the baseline spec for implementing the full Face Lock flow end to end.

