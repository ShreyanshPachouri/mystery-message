import UserModel from "../../../model/user"
import dbConnect from "@/src/lib/dbConnect";
import { Message } from "../../../model/user"
import { sendMessageRequestSchema } from "@/src/schemas/messageSchema";
import { moderateMessage } from "@/src/lib/moderation";
import { sendRatelimit, getClientIp } from "@/src/lib/ratelimit";

export async function POST(req: Request){
    // 0. Rate limit first: protects the DB lookup and the Gemini call
    const { success, reset } = await sendRatelimit.limit(getClientIp(req))
    
    if (!success) {
        const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000))
        
        return Response.json(
            {
                success: false,
                message: "You're sending messages too fast. Please wait a minute.",
            },
            { status: 429, headers: { "Retry-After": String(retryAfter) } }
        )
    }

    // 1. Parse + validate the body (free check, before DB or Gemini)
    let body: unknown;
    try {
        body = await req.json()
    } catch {
        return Response.json(
            { success: false, message: "Invalid request" },
            { status: 400 }
        )
    }

    const parsed = sendMessageRequestSchema.safeParse(body)
    if (!parsed.success) {
        return Response.json(
            {
                success: false,
                message: parsed.error.issues[0]?.message ?? "Invalid request",
            },
            { status: 400 }
        )
    }

    const { username, content } = parsed.data

    try{
        await dbConnect()

        // 2. Cheap DB checks before the paid Gemini call
        const user = await UserModel.findOne({username})

        if(!user){
            return Response.json({
            success: false,
            message: "User not found"
        },
        {status: 404})
        }

        if(!user.isAcceptingMessage){
            return Response.json({
            success: false,
            message: "User is not accepting messages"
        },
        {status: 403})
        }

        // 3. Moderation
        const moderation = await moderateMessage(content)

        if (moderation.status === "blocked") {
            console.warn("[send-message] blocked:", {
                username,
                category: moderation.category,
                reason: moderation.reason,
            })
            return Response.json({
                success: false,
                message: `Your message was flagged for ${moderation.category.replace("_", " ")} and wasn't sent.`
            },
            {status: 422})
        }

        if (moderation.status === "unchecked") {
            // Fail open: deliver anyway so a Gemini outage doesn't break sending
            console.warn("[send-message] moderation unavailable, delivering unchecked:", { username })
        }

        // 4. Save
        const newMessage = { content, createdAt: new Date()}
        user.messages.push(newMessage as Message)
        await user.save()

        return Response.json({
            success: true,
            message: "Message sent successfully"
        },
        {status: 200})
    }

    catch(error){
        console.log("Error adding messages: ", error)
        
        return Response.json({
            success: false,
            message: "Error adding messages:"
        },
        {status: 500})
    }
}