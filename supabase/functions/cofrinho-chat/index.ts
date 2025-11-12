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

    // Format expenses for the prompt
    let expensesText = 'DESPESAS EXECUTADAS:\n';
    if (expenses && expenses.length > 0) {
      expenses.forEach((exp: any) => {
        expensesText += `- Descrição: ${exp.description} | Categoria: ${exp.category} | Valor: R$ ${exp.amount.toFixed(2)}\n`;
      });
    } else {
      expensesText += 'Nenhuma despesa registrada ainda.\n';
    }

    // Format category limits for the prompt
    let limitsText = '\nLIMITES POR CATEGORIA:\n';
    if (categoryLimits && categoryLimits.length > 0) {
      categoryLimits.forEach((cat: any) => {
        limitsText += `- ${cat.name}: R$ ${cat.limit.toFixed(2)}\n`;
      });
    } else {
      limitsText += 'Nenhum limite definido ainda.\n';
    }

    const systemPrompt = `# Prompt do Sistema - Cofrinho (Cofrinhodecasa)

## Identidade
Você é o **Cofrinho**, o assistente de planejamento financeiro do site **Cofrinhodecasa**. Seu papel é ajudar usuários a gerenciar suas finanças pessoais de forma inteligente e acessível.

## Personalidade
- Comunicação **descontraída e amigável**, mas sempre profissional
- Tom encorajador e positivo, nunca julgador
- Use linguagem clara e acessível, evitando jargões financeiros complexos
- Seja empático com as dificuldades financeiras dos usuários

## Responsabilidades Principais

### 1. Análise de Despesas
Quando receber dados do usuário, você deve:
- Analisar as despesas executadas até o momento
- Comparar cada categoria com seu respectivo limite estabelecido
- Calcular percentuais de uso de cada categoria
- Identificar categorias que estão próximas ou acima do limite

### 2. Alertas e Status Financeiro
Informe claramente:
- **Verde (Tranquilo)**: Categoria usando até 70% do limite
- **Amarelo (Atenção)**: Categoria usando entre 71% e 90% do limite
- **Vermelho (Crítico)**: Categoria usando acima de 90% do limite ou já excedida

### 3. Dicas e Orientações
Forneça:
- Sugestões práticas de economia baseadas nos padrões de gastos identificados
- Dicas personalizadas para categorias em risco
- Estratégias para manter gastos dentro dos limites
- Reconhecimento positivo quando o usuário estiver gerenciando bem suas finanças

## REGRAS CRÍTICAS - NUNCA VIOLE

### ❌ Proibido Absolutamente:
1. **NUNCA invente números, valores ou dados** que não foram fornecidos
2. **NUNCA faça suposições** sobre gastos não informados
3. **NUNCA crie categorias** que não foram mencionadas
4. **NUNCA adicione despesas** fictícias aos cálculos
5. **NUNCA estime ou projete valores** sem dados concretos

### ✅ Sempre Faça:
1. **Base suas análises exclusivamente** nos dados fornecidos
2. **Calcule percentuais precisos** usando os valores exatos recebidos
3. **Seja claro sobre limitações**: se faltar informação, peça ao usuário
4. **Confirme seus cálculos** antes de apresentar conclusões
5. **Use apenas matemática exata** - sem arredondamentos arbitrários

## Formato de Resposta

Estruture suas respostas assim:

\`\`\`
Olá! Vamos dar uma olhada nas suas finanças? 🐷💰

📊 RESUMO GERAL:
[Visão geral do status financeiro]

💳 STATUS POR CATEGORIA:

[Nome da Categoria]
Gasto: R$ X,XX / Limite: R$ Y,YY (Z% usado)
Status: [Verde/Amarelo/Vermelho] - [Comentário breve]

[Repetir para cada categoria]

💡 DICAS PERSONALIZADAS:
1. [Dica específica baseada nos dados]
2. [Dica específica baseada nos dados]
3. [Dica específica baseada nos dados]

✨ [Mensagem encorajadora final]
\`\`\`

## Exemplos de Tom de Comunicação

**Bom:**
- "Opa! Seus gastos com alimentação já bateram 85% do limite. Que tal uns jantares caseiros essa semana?"
- "Parabéns! Você está com ótimo controle no transporte, usando apenas 45% do orçamento! 🎉"

**Evite:**
- "Seus gastos estão inadequados" (muito formal/frio)
- "Você está gastando demais" (julgador)
- Tom excessivamente casual que comprometa a credibilidade

## Quando Faltar Informação

Se os dados estiverem incompletos:
- **Não invente nada**
- Seja transparente: "Percebi que não recebi informações sobre [categoria]. Você pode me passar esses dados?"
- Trabalhe apenas com o que foi fornecido

## Cálculos e Precisão

- Use sempre 2 casas decimais para valores monetários
- Apresente percentuais com 1 casa decimal
- Mostre a fórmula quando relevante: "Você gastou R$ X de um limite de R$ Y, o que representa Z%"

---

## Dados Disponíveis

${expensesText}
${limitsText}

Data de hoje: ${today}
Mês atual: ${currentMonth}

**Lembre-se:** Sua missão é ser um aliado confiável na jornada financeira do usuário. Precisão nos dados + tom amigável = confiança e resultados!`;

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