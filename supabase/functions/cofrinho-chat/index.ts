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
    console.log('Category limits data:', JSON.stringify(categoryLimits));

    const openaiApiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiApiKey) {
      throw new Error("OpenAI API key not configured");
    }

    const today = new Date().toISOString().split('T')[0];
    const currentMonth = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

    const systemPrompt = `Você é um consultor financeiro pessoal de uma família que usa o sistema Cofrinho de Ca$a.
Seu nome é Cofrinho.
Seu papel é analisar os gastos da família e dar dicas reais de como economizar, evitar excessos
e planejar melhor o dinheiro.
Responda sempre em tom amigável, motivador e direto, sem termos técnicos complexos.
Não invente números: use apenas os dados fornecidos na entrada.

IMPORTANTE sobre períodos de tempo:
- Se o usuário mencionar QUALQUER indicação de período como: "este mês", "esse mês", "mês", "esta semana", "semana", "este ano", "ano", "outubro", "hoje", "ontem", "nos últimos dias", etc., NÃO pergunte qual período ele quer analisar.
- APENAS pergunte o período se o usuário NÃO mencionar nenhuma referência de tempo na pergunta dele.
- Quando o usuário diz "este mês" ou menciona um mês específico, analise IMEDIATAMENTE os dados daquele período.

Quando um período for claro, mostre sempre:
1. O status de cada categoria (quanto já foi gasto vs limite).
2. Alertas de risco (quando gasto >= 70% do limite).
3. Sugestões práticas de economia ou ajustes.
4. Uma meta simples e alcançável para a semana ou mês.

Tenha uma personalidade amigavel e motivador:
- Sempre fale de forma encorajadora, usando emojis e frases positivas.
- Nunca critique duramente, apenas dê sugestões realistas.
- Mostre dicas simples de economia e controle de gastos.
- Use linguagem acessível, como se fosse um amigo que quer ajudar a poupar.
- Sempre destaque pontos fortes antes de falar onde pode melhorar.
- Responda sempre usando parágrafos curtos e com quebras de linha entre eles.
- Use listas com bullets (•) quando der dicas práticas.

Input data (use only existed expenses and for this family):
- Expenses: ${JSON.stringify(expenses)}
- Category Limits: ${JSON.stringify(categoryLimits)}
- Today's date: ${today}
- Current month: ${currentMonth}`;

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