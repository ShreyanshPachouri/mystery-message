import { google } from '@ai-sdk/google';
import { streamText } from 'ai';
import { suggestRatelimit } from '@/src/lib/ratelimit';

export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      '127.0.0.1';

    const { success, reset } = await suggestRatelimit.limit(ip);

    if (!success) {
      const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
      return new Response(
        `Too many requests. Please try again in ${retryAfter} seconds.`,
        { status: 429, headers: { 'Retry-After': String(retryAfter) } }
      );
    }

    const prompt =
      "Create a list of three open-ended and engaging questions formatted as a single string. Each question should be separated by '||'. These questions are for an anonymous social messaging platform and should be suitable for a diverse audience. Avoid personal or sensitive topics, focusing instead on universal themes that encourage friendly interaction. For example, your output should be structured like this: 'What's a hobby you've recently started?||If you could have dinner with any historical figure, who would it be?||What's a simple thing that makes you happy?'. Output only the questions, with no numbering, quotes, or extra text.";

    const result = streamText({
      model: google('gemini-flash-lite-latest'),
      prompt,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(15_000),
      onError: ({ error }) => {
        console.error('[suggest-messages] stream error:', error);
      },
      onFinish: ({ text, finishReason, usage, response }) => {
        console.log('[suggest-messages] finished', {
          modelId: response.modelId,
          finishReason,
          textLength: text.length,
          usage,
        });
      },
    });

    return result.toUIMessageStreamResponse({
      onError: () =>
        'Suggestions are unavailable right now. Please try again in a moment.',
    });
  } catch (error) {
    console.error('Error in suggest-messages route:', error);
    return Response.json(
      { success: false, message: 'Failed to generate suggestions' },
      { status: 500 }
    );
  }
}