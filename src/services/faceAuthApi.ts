export type FacePayload = {
  userId: string;
  embedding: number[];
  metadata?: Record<string, unknown>;
};

type BaseResponse = {
  success: boolean;
  message?: string;
};

type VerifyResponse = BaseResponse & {
  verified: boolean;
  score: number;
  threshold: number;
};

const DEFAULT_BASE_URL = 'https://your-backend.example.com';
const API_BASE_URL = (globalThis as any).__FACE_API_BASE_URL__ ?? DEFAULT_BASE_URL;
const shouldMock = !API_BASE_URL || API_BASE_URL.includes('example.com');

async function post<T>(path: string, body: unknown): Promise<T> {
  if (shouldMock) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return {
      success: true,
      verified: true,
      score: 0.78,
      threshold: 0.65,
    } as T;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `Request failed with ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function enrollFace(payload: FacePayload): Promise<BaseResponse> {
  return post<BaseResponse>('/face/enroll', payload);
}

export async function verifyFace(payload: FacePayload): Promise<VerifyResponse> {
  return post<VerifyResponse>('/face/verify', payload);
}

