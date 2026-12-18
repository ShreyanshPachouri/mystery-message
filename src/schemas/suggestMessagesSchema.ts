import { z } from 'zod'
import { usernameValidation } from './signUpSchema'

export const VIBES = ['friendly', 'funny', 'deep', 'curious'] as const;
export type Vibe = (typeof VIBES)[number];

export const suggestRequestSchema = z.object({
  username: usernameValidation,
  vibe: z.enum(VIBES),
});

export const suggestMessagesSchema = z.object({
    suggestions: z.array(z
    .string()
    .describe('One question of at most 15 words that someone could send anonymously. No numbering, no quotes.'))
    .length(3)
    .describe('Exactly three different questions.')
})

export type suggestMessages = z.infer<typeof suggestMessagesSchema>