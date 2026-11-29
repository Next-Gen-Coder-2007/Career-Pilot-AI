import { getGenerativeModel, type Schema } from 'firebase/ai';
import { firebaseAI, isFirebaseConfigured } from './firebase';

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'] as const;

export interface StructuredAIRequest<T> {
  systemInstruction: string;
  prompt: string;
  responseSchema: Schema;
  validator: (raw: unknown) => T | null;
  temperature?: number;
}

export async function generateStructuredAI<T>(
  req: StructuredAIRequest<T>
): Promise<{ data: T | null; error: string | null }> {
  if (!isFirebaseConfigured) {
    return {
      data: null,
      error: 'Firebase is not configured. Add your Firebase Web SDK keys to .env.local.',
    };
  }

  let lastError = 'Firebase AI Logic inference failed.';

  for (const modelName of GEMINI_MODELS) {
    try {
      const model = getGenerativeModel(firebaseAI, {
        model: modelName,
        systemInstruction: req.systemInstruction,
        generationConfig: {
          temperature: req.temperature ?? 0.25,
          responseMimeType: 'application/json',
          responseSchema: req.responseSchema,
        },
      });

      const result = await model.generateContent(req.prompt);
      const text = result.response.text();
      if (!text || !text.trim()) {
        return { data: null, error: 'Firebase AI Logic returned an empty response.' };
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        return { data: null, error: 'Firebase AI Logic returned malformed JSON.' };
      }

      const validated = req.validator(parsed);
      if (!validated) {
        return { data: null, error: 'AI response failed schema validation.' };
      }

      return { data: validated, error: null };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Firebase AI Logic inference failed.';
      lastError = message;
      const isModelNotFound =
        message.includes('404') || message.toLowerCase().includes('not found');
      if (!isModelNotFound) {
        return { data: null, error: message };
      }
    }
  }

  return { data: null, error: lastError };
}
