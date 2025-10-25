import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface TelegramRequest {
  chatId?: string;
  message: string;
  userId?: string;
  isTest?: boolean;
}

interface TelegramResult {
  success: boolean;
  error?: string;
  details?: any;
}

async function sendTelegramMessage(chatId: string, message: string): Promise<TelegramResult> {
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");

  if (!botToken) {
    return {
      success: false,
      error: "TELEGRAM_BOT_TOKEN not configured in Supabase secrets"
    };
  }

  try {
    const telegramUrl = `https://api.telegram.org/bot${botToken}/sendMessage`;

    const response = await fetch(telegramUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "Markdown",
      }),
    });

    const result = await response.json();

    if (!result.ok) {
      return {
        success: false,
        error: result.description || "Telegram API error",
        details: result
      };
    }

    return { success: true };
  } catch (error: any) {
    return {
      success: false,
      error: `Network error: ${error.message}`,
      details: error.toString()
    };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("No authorization header provided");
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();

    if (authError) {
      throw new Error(`Auth error: ${authError.message}`);
    }

    if (!user) {
      throw new Error("User not authenticated");
    }

    const body: TelegramRequest = await req.json();
    const { chatId, message, userId, isTest } = body;

    if (!chatId) {
      throw new Error("Chat ID is required");
    }

    if (!message) {
      throw new Error("Message is required");
    }

    const result = await sendTelegramMessage(chatId, message);

    if (!result.success) {
      throw new Error(result.error || "Failed to send Telegram message");
    }

    if (isTest && chatId) {
      const { error: updateError } = await supabaseClient
        .from("profiles")
        .update({ telegram_chat_id: chatId })
        .eq("id", user.id);

      if (updateError) {
        console.error("Failed to update profile:", updateError);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Telegram notification sent successfully",
        chatId: chatId
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error: any) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || "Unknown error",
        details: error.toString()
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  }
});
