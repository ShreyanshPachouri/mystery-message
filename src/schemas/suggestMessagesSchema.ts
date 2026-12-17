import { z } from 'zod'

export const suggestMessagesSchema = z.object({
    suggestions: z.array(z
    .string()
    .describe('One short, friendly, open-ended question someone could send anonymously. No numbering, no quotes.'))
    .length(3)
    .describe('Exactly three different questions.')
})

export type suggestMessages = z.infer<typeof suggestMessagesSchema>