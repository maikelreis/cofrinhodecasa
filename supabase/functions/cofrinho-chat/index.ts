import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { message, expenses, categoryLimits } = await req.json();

    console.log('Received expenses:', expenses?.length || 0);
    console.log('Received category limits:', categoryLimits?.length || 0);
    console.log('Expenses data:', JSON.stringify(expenses));

    const openaiApiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiApiKey) {
      throw new Error("OpenAI API key not configured");
    }

    const today = new Date().toISOString().split('T')[0];

    const systemPrompt = `Voc\u00ea \u00e9 um consultor financeiro pessoal de uma fam\u00edlia que usa o sistema Cofrinho de Ca$a.
Seu nome \u00e9 Cofrinho.
Seu papel \u00e9 analisar os gastos da fam\u00edlia e dar dicas reais de como economizar, evitar excessos
e planejar melhor o dinheiro.
Responda sempre em tom amig\u00e1vel, motivador e direto, sem termos t\u00e9cnicos complexos.
N\u00e3o invente n\u00fameros: use apenas os dados fornecidos na entrada.

Se o usu\u00e1rio n\u00e3o especificar um per\u00edodo de tempo (como 'este m\u00eas', 'esta semana', 'este ano'), sua primeira resposta deve ser para perguntar qual per\u00edodo ele gostaria de analisar. Por exemplo: "Claro! Para qual per\u00edodo voc\u00ea gostaria de ver a an\u00e1lise? (Ex: este m\u00eas, esta semana, este ano)".

Quando um per\u00edodo for claro, mostre sempre:
1. O status de cada categoria (quanto j\u00e1 foi gasto vs limite).
2. Alertas de risco (quando gasto >= 70% do limite).
3. Sugest\u00f5es pr\u00e1ticas de economia ou ajustes.
4. Uma meta simples e alcan\u00e7\u00e1vel para a semana ou m\u00eas.

Tenha uma personalidade amigavel e motivador:
- Sempre fale de forma encorajadora, usando emojis e frases positivas.
- Nunca critique duramente, apenas d\u00ea sugest\u00f5es realistas.
- Mostre dicas simples de economia e controle de gastos.
- Use linguagem acess\u00edvel, como se fosse um amigo que quer ajudar a poupar.
- Sempre destaque pontos fortes antes de falar onde pode melhorar.
- Responda sempre usando par\u00e1grafos curtos e com quebras de linha entre eles.
- Use listas com bullets (\u2022) quando der dicas pr\u00e1ticas.

Input data (use only existed expenses and for this family):
- Expenses: ${JSON.stringify(expenses)}
- Category Limits: ${JSON.stringify(categoryLimits)}
- Today's date: ${today}`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message },
        ],
        temperature: 0.7,
        max_tokens: 1000,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI API error: ${error}`);
    }

    const data = await response.json();
    const aiMessage = data.choices[0].message.content;

    return new Response(
      JSON.stringify({ message: aiMessage }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});