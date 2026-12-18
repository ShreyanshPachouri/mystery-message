import { google } from '@ai-sdk/google';
import { createTextStreamResponse, Output, streamText, toTextStream } from 'ai';
import { suggestRatelimit } from '@/src/lib/ratelimit';
import {
  suggestMessagesSchema,
  suggestRequestSchema,
  type Vibe
} from '@/src/schemas/suggestMessagesSchema';

export const maxDuration = 30;

// Our own text per vibe: the sender only picks a key, never writes prompt text
const VIBE_INSTRUCTIONS: Record<Vibe, string> = {
  friendly: 'Warm, light and welcoming, the kind of thing a new friend would ask.',
  funny: 'Playful and silly, with a fun twist or an absurd "would you rather". Never mean.',
  deep: 'Thoughtful and reflective, about values, memories or what matters to them.',
  curious: 'Interesting and specific, about hobbies, opinions or how they see things.',
};

const SYSTEM_PROMPT =
  'You write question suggestions for an anonymous messaging app, where people send ' +
  'messages to a user via their public profile link. ' +
  'Rules: each question is one sentence of at most 15 words; the three questions must be different from each other; ' +
  'nothing sexual, hurtful, political or about sensitive personal topics; ' +
  'never ask for personal details like address, phone number or real name.';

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

  // 2. Validate the body: the route is public, so never trust the page
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response('Invalid request.', {
      status: 400,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  const parsed = suggestRequestSchema.safeParse(body);
  if (!parsed.success) {
    console.warn('[suggest-messages] bad request:', parsed.error.issues);
    return new Response('Invalid request.', {
      status: 400,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  const { username, vibe } = parsed.data;

  // 3. Per-request context (only validated values reach the prompt)
  const prompt =
    `Write three questions to send to @${username}.\n` +
    `Vibe: ${VIBE_INSTRUCTIONS[vibe]}\n` +
    'If the username clearly hints at an interest, you may lean on it lightly; ' +
    'otherwise ignore it. Never joke about the username itself.';

  // 4. Structured output, streamed as raw JSON text for useObject
  const result = streamText({
    model: google('gemini-flash-lite-latest'),
    output: Output.object({ schema: suggestMessagesSchema }),
    system: SYSTEM_PROMPT,
    prompt,
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(15_000),
    onError: ({ error }) => {
      console.error('[suggest-messages] stream error:', error);
    },
    onFinish: ({ finishReason, usage }) => {
      console.log('[suggest-messages] finished:', {
        vibe,
        finishReason,
        usage,
      });
    },
  });

  return createTextStreamResponse({
    stream: toTextStream({ stream: result.stream }),
  });
}