import { google } from '@ai-sdk/google';
import { createTextStreamResponse, Output, streamText, toTextStream } from 'ai';
import { suggestRatelimit } from '@/src/lib/ratelimit';
import { suggestMessagesSchema } from '@/src/schemas/suggestMessagesSchema';

export const maxDuration = 30;

export async function POST(req: Request) {
  // 1. Rate limit first (cheapest check, protects the Gemini quota)
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '127.0.0.1';
  const { success, reset } = await suggestRatelimit.limit(ip);

  if (!success) {
    const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
    return new Response('Too many requests. Please try again in a minute.', {
      status: 429,
      headers: {
        'Content-Type': 'text/plain',
        'Retry-After': String(retryAfter),
      },
    });
  }

  // 2. Prompt says WHAT to write; the schema decides the SHAPE
  const prompt =
    'Create three open-ended, engaging questions for an anonymous social messaging platform like Qooh.me. ' +
    'They should suit a diverse audience: avoid personal or sensitive topics and focus on universal themes ' +
    'that encourage friendly interaction. Keep each question short (one sentence).';

  // 3. Structured output, streamed as raw JSON text for useObject
  const result = streamText({
    model: google('gemini-flash-lite-latest'),
    output: Output.object({ schema: suggestMessagesSchema }),
    prompt,
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(15_000),
    onError: ({ error }) => {
      console.error('[suggest-messages] stream error:', error);
    },
    onFinish: ({ finishReason, usage }) => {
      console.log('[suggest-messages] finished:', { finishReason, usage });
    },
  });

  return createTextStreamResponse({
    stream: toTextStream({ stream: result.stream }),
  });
}
