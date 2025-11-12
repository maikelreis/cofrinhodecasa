import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

async function sendTelegramMessage(chatId: string, message: string): Promise<boolean> {
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");

  if (!botToken) {
    console.error("TELEGRAM_BOT_TOKEN not configured");
    return false;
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
      console.error("Telegram API error:", result);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Error sending Telegram message:", error);
    return false;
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
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const body = await req.json().catch(() => ({}));
    const { familyId, categoryId } = body;

    let categoriesQuery = supabaseClient
      .from("categories")
      .select("id, name, limit_amount, family_id");

    if (familyId) {
      categoriesQuery = categoriesQuery.eq("family_id", familyId);
    }

    const { data: categories, error: catError } = await categoriesQuery;

    if (catError) throw catError;

    let expensesQuery = supabaseClient
      .from("expenses")
      .select("category_id, amount");

    if (categoryId) {
      expensesQuery = expensesQuery.eq("category_id", categoryId);
    }

    const { data: expenses, error: expError } = await expensesQuery;

    if (expError) throw expError;

    const categorySpending: Record<string, number> = {};

    expenses?.forEach((exp) => {
      if (!categorySpending[exp.category_id]) {
        categorySpending[exp.category_id] = 0;
      }
      categorySpending[exp.category_id] += Number(exp.amount);
    });

    const alerts: any[] = [];

    categories?.forEach((cat) => {
      const spent = categorySpending[cat.id] || 0;
      const limit = Number(cat.limit_amount);
      const percentage = limit > 0 ? (spent / limit) * 100 : 0;

      let alertLevel = null;
      if (percentage >= 95) alertLevel = "95";
      else if (percentage >= 85) alertLevel = "85";
      else if (percentage >= 70) alertLevel = "70";

      if (alertLevel) {
        alerts.push({
          category_id: cat.id,
          category_name: cat.name,
          spent,
          limit,
          percentage: percentage.toFixed(2),
          alert_level: alertLevel,
          family_id: cat.family_id,
        });
      }
    });

    const { data: alertSettings, error: usersError } = await supabaseClient
      .from("alert_settings")
      .select("user_id, email_enabled, push_enabled, telegram_enabled, threshold_70, threshold_85, threshold_95");

    if (usersError) throw usersError;

    const { data: profiles, error: profilesError } = await supabaseClient
      .from("profiles")
      .select("id, telegram_chat_id, family_id, email");

    if (profilesError) throw profilesError;

    const notificationsSent: any[] = [];

    console.log(`Found ${alerts.length} alerts to process`);
    console.log(`Found ${alertSettings?.length || 0} alert settings`);
    console.log(`Found ${profiles?.length || 0} profiles`);

    for (const alert of alerts) {
      console.log(`Processing alert for category: ${alert.category_name} at ${alert.percentage}%`);

      for (const settings of alertSettings || []) {
        const profile = profiles?.find(p => p.id === settings.user_id);

        if (!profile) {
          console.log(`No profile found for user_id: ${settings.user_id}`);
          continue;
        }

        if (profile.family_id !== alert.family_id) {
          console.log(`Family mismatch: profile family ${profile.family_id} vs alert family ${alert.family_id}`);
          continue;
        }

        const shouldNotify =
          (alert.alert_level === "70" && settings.threshold_70) ||
          (alert.alert_level === "85" && settings.threshold_85) ||
          (alert.alert_level === "95" && settings.threshold_95);

        console.log(`Should notify user ${settings.user_id}: ${shouldNotify} (level: ${alert.alert_level})`);
        console.log(`Settings - telegram: ${settings.telegram_enabled}, email: ${settings.email_enabled}`);

        if (!shouldNotify) {
          continue;
        }

        const emoji = alert.alert_level === "95" ? "\ud83d\udea8" : alert.alert_level === "85" ? "\u26a0\ufe0f" : "\ud83d\udcca";
        const message = `${emoji} *Budget Alert*\n\n*Category:* ${alert.category_name}\n*Usage:* ${alert.percentage}%\n*Spent:* R$ ${alert.spent.toFixed(2)}\n*Limit:* R$ ${alert.limit.toFixed(2)}\n\nThreshold: ${alert.alert_level}%`;

        if (settings.telegram_enabled && profile.telegram_chat_id) {
          console.log(`Sending Telegram notification to ${profile.telegram_chat_id}`);
          const sent = await sendTelegramMessage(profile.telegram_chat_id, message);

          if (sent) {
            notificationsSent.push({
              user_id: settings.user_id,
              channel: "telegram",
              category: alert.category_name,
              percentage: alert.percentage,
              alert_level: alert.alert_level,
            });
            console.log(`Telegram notification sent successfully`);
          } else {
            console.log(`Failed to send Telegram notification`);
          }
        }

        if (settings.email_enabled && profile.email) {
          console.log(`Email notifications not yet implemented for ${profile.email}`);
        }
      }
    }

    console.log(`Total notifications sent: ${notificationsSent.length}`);

    return new Response(
      JSON.stringify({
        alerts,
        notificationsSent,
        totalAlerts: alerts.length,
        totalNotifications: notificationsSent.length,
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error: any) {
    console.error("Error in check-budget-alerts:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  }
});
