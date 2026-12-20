import { z } from "zod";
import { usernameValidation } from "./signUpSchema";

export const messageSchema = z.object({
    content: z
    .string()
    .min(1, { message: "Message content cannot be empty" })
    .max(500, { message: "Message content cannot exceed 500 characters" }),
});

// What /api/send-message accepts: the form's fields + who it's for
export const sendMessageRequestSchema = messageSchema.extend({
    username: usernameValidation,
});