export {
  GROQ_MODELS_ENDPOINT,
  GROQ_TRANSCRIPTIONS_ENDPOINT,
  GROQ_WHISPER_MODEL,
  ProviderApiError as GroqApiError,
  parseRetryAfterSeconds,
} from './providers';
import { testProviderConnection, transcribeChunkWithCloudProvider } from './providers';
import type { LectureLanguage } from '../types';

export async function testGroqApiConnection(apiKey: string) {
  return testProviderConnection('groq', apiKey);
}

export function transcribeChunkWithGroq(params: {
  wavBlob: Blob;
  chunkIndex: number;
  apiKey: string;
  language: LectureLanguage;
  prompt?: string;
  includeTimestamps?: boolean;
  signal?: AbortSignal;
  onUploadProgress?: (percent: number) => void;
  onUploadFinished?: () => void;
}) {
  return transcribeChunkWithCloudProvider({
    provider: 'groq',
    model: 'whisper-large-v3-turbo',
    ...params,
  });
}
