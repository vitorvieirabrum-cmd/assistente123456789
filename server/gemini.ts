import { GoogleGenAI, Type } from '@google/genai';
import { computeFinancialSummary, computeProductMetrics, formatBRL, todayISO } from '../src/lib/accounting';
import type { ExecutiveAnalysis, LedgerState } from '../src/types';
import type { AiParsedOperation } from './store';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no ambiente do servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface ChatAiResult {
  reply: string;
  operations: AiParsedOperation[];
}

export async function processChatWithAI(params: {
  message: string;
  imageBase64?: string;
  imageMimeType?: string;
  state: LedgerState;
}): Promise<ChatAiResult> {
  const ai = getAiClient();
  const { message, imageBase64, imageMimeType, state } = params;

  const summary = computeFinancialSummary(state.products, state.transactions);
  const productMetrics = computeProductMetrics(state.products, state.transactions);

  const inventoryContext =
    productMetrics.length === 0
      ? 'Nenhum produto cadastrado no estoque ainda.'
      : productMetrics
          .map(
            (pm) =>
              `- ${pm.product.name} (cat: ${pm.product.category}): estoque=${pm.product.stockQty} un. (mín=${pm.product.minStock}), custoMédio=${formatBRL(pm.product.avgCost)}, preçoVenda=${formatBRL(pm.product.salePrice)}, margem=${pm.marginPct.toFixed(1)}%, vendidos=${pm.soldQty} un., lucroRealizado=${formatBRL(pm.realizedProfit)}`
          )
          .join('\n');

  const recentTxContext =
    state.transactions.length === 0
      ? 'Nenhuma movimentação registrada ainda.'
      : state.transactions
          .slice(0, 15)
          .map(
            (tx) =>
              `- [${tx.date}] (${tx.type}) ${tx.description} | cat=${tx.category} | valor=${formatBRL(tx.totalAmount)}`
          )
          .join('\n');

  const recentChatContext = state.messages
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Usuário' : 'Assistente'}: ${m.content}`)
    .join('\n');

  const systemInstruction = `Você é o ContaClara, um contador e gestor financeiro/de estoque especialista em varejo e pequenos negócios no Brasil.
Seu trabalho é conversar naturalmente em Português (BR) com o usuário, interpretar descrições de entradas de dinheiro, gastos/despesas, compras de mercadorias (entrada de estoque), vendas de produtos (saída de estoque) e ajustes de catálogo/estoque, além de responder perguntas analíticas sobre balanço, margens de lucro e estoque.

Data de hoje: ${todayISO()}

ESTADO ATUAL DO NEGÓCIO:
- Saldo em caixa: ${formatBRL(summary.cashBalance)} (Entradas totais: ${formatBRL(summary.totalInflows)}, Saídas totais: ${formatBRL(summary.totalOutflows)})
- Receita de vendas: ${formatBRL(summary.salesRevenue)} | CMV (Custo das mercadorias vendidas): ${formatBRL(summary.totalCogs)} | Lucro Bruto: ${formatBRL(summary.grossProfit)} (${summary.grossMarginPct.toFixed(1)}%)
- Despesas operacionais: ${formatBRL(summary.operatingExpenses)} | Lucro Líquido: ${formatBRL(summary.netProfit)} (${summary.netMarginPct.toFixed(1)}%)
- Valor total parado em estoque (a custo): ${formatBRL(summary.inventoryCostValue)} (${summary.totalUnitsInStock} unidades em ${summary.totalSkus} produtos)
- Potencial de venda do estoque atual: ${formatBRL(summary.inventoryRetailValue)}

ESTOQUE E MARGENS ATUAIS:
${inventoryContext}

ÚLTIMAS MOVIMENTAÇÕES:
${recentTxContext}

HISTÓRICO RECENTE DA CONVERSA:
${recentChatContext || 'Início da conversa.'}

REGRAS DE INTERPRETAÇÃO:
1. Se o usuário descrever uma COMPRA de produto para revenda ou reposição de estoque, emita uma operação PURCHASE_PRODUCT.
   - Se o usuário citar o custo unitário E a quantidade, calcule/preencha quantity e unitCost (e totalAmount = quantity * unitCost).
   - Se citar o valor total e a quantidade (ex: "comprei 10 camisetas por R$ 300"), preencha quantity=10, totalAmount=300, unitCost=30.
   - Se o usuário mencionar também o preço de venda desejado (ex: "para vender a R$ 79"), preencha unitPrice=79.
   - Se o usuário mencionar um gasto adicional separado na mesma frase (ex: "e paguei R$ 50 de frete"), emita também uma operação EXPENSE para o frete (category: "Frete e Logística") para que o caixa e o balanço reflitam tudo!
2. Se o usuário descrever uma VENDA de produto, emita SELL_PRODUCT com productName (casando com o nome existente no estoque sempre que possível!), quantity, unitPrice (ou totalAmount), paymentMethod se informado.
3. Se o usuário descrever um GASTO / CONTA / DESPESA (aluguel, luz, internet, embalagem, tráfego pago, salário, imposto, frete), emita EXPENSE com totalAmount positivo, category clara e description objetiva.
4. Se o usuário descrever uma ENTRADA de dinheiro que não seja venda de produto (ex: prestação de serviço, aporte, reembolso), emita INCOME.
5. Se o usuário pedir para cadastrar preço de venda, corrigir estoque manualmente, definir estoque mínimo ou atualizar custo sem movimentação financeira, emita ADJUST_PRODUCT.
6. Se o usuário estiver apenas fazendo uma PERGUNTA ou pedindo um BALANÇO / ANÁLISE (sem relatar novas transações), retorne operations: [] e responda com números exatos baseados no ESTADO ATUAL acima.
7. Nunca invente valores que não foram ditos ou não estejam no estado atual. Se faltar uma informação essencial (por exemplo, vendeu um produto novo sem preço e sem preço cadastrado), pergunte de forma cordial e não registre a operação incompleta.
8. Na resposta ("reply"), seja claro, direto, humano e use formatação limpa (R$ X,XX), mostrando o impacto no estoque, margem ou caixa quando relevante.`;

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (imageBase64 && imageMimeType) {
    parts.push({
      inlineData: {
        mimeType: imageMimeType,
        data: imageBase64,
      },
    });
  }
  parts.push({
    text:
      message.trim() ||
      'Analise este comprovante ou nota fiscal anexada e extraia os lançamentos financeiros e de mercadorias.',
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [{ role: 'user', parts }],
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description:
              'Resposta clara em português para o usuário explicando o que foi lançado ou respondendo à análise solicitada.',
          },
          operations: {
            type: Type.ARRAY,
            description: 'Lista de operações financeiras e de estoque extraídas da mensagem.',
            items: {
              type: Type.OBJECT,
              properties: {
                opType: {
                  type: Type.STRING,
                  description:
                    'Tipo da operação: PURCHASE_PRODUCT, SELL_PRODUCT, ADJUST_PRODUCT, EXPENSE ou INCOME.',
                },
                productName: {
                  type: Type.STRING,
                  description: 'Nome do produto (quando aplicável).',
                },
                category: {
                  type: Type.STRING,
                  description: 'Categoria do produto ou da despesa/receita.',
                },
                quantity: {
                  type: Type.NUMBER,
                  description: 'Quantidade de unidades.',
                },
                unitCost: {
                  type: Type.NUMBER,
                  description: 'Custo unitário em reais.',
                },
                unitPrice: {
                  type: Type.NUMBER,
                  description: 'Preço unitário de venda em reais.',
                },
                minStock: {
                  type: Type.NUMBER,
                  description: 'Estoque mínimo de alerta.',
                },
                totalAmount: {
                  type: Type.NUMBER,
                  description: 'Valor financeiro total da operação em reais.',
                },
                description: {
                  type: Type.STRING,
                  description: 'Descrição curta da movimentação.',
                },
                paymentMethod: {
                  type: Type.STRING,
                  description: 'Meio de pagamento (Pix, Cartão, Dinheiro, Boleto, etc.).',
                },
                date: {
                  type: Type.STRING,
                  description: 'Data no formato YYYY-MM-DD.',
                },
              },
              required: ['opType', 'description'],
            },
          },
        },
        required: ['reply', 'operations'],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as {
    reply?: string;
    operations?: AiParsedOperation[];
  };

  return {
    reply:
      parsed.reply?.trim() ||
      'Entendido! Atualizei as informações conforme sua solicitação.',
    operations: Array.isArray(parsed.operations) ? parsed.operations : [],
  };
}

export async function generateExecutiveBalanceAnalysis(
  state: LedgerState
): Promise<ExecutiveAnalysis> {
  const ai = getAiClient();
  const summary = computeFinancialSummary(state.products, state.transactions);
  const productMetrics = computeProductMetrics(state.products, state.transactions);

  const prompt = `Analise os dados reais abaixo de um negócio e gere um diagnóstico executivo objetivo em Português (BR):

RESUMO FINANCEIRO:
- Saldo em Caixa: ${formatBRL(summary.cashBalance)}
- Receita de Vendas: ${formatBRL(summary.salesRevenue)} | Outras Entradas: ${formatBRL(summary.otherIncome)}
- CMV (Custo das Mercadorias Vendidas): ${formatBRL(summary.totalCogs)}
- Lucro Bruto: ${formatBRL(summary.grossProfit)} (${summary.grossMarginPct.toFixed(1)}%)
- Despesas Operacionais: ${formatBRL(summary.operatingExpenses)}
- Lucro Líquido: ${formatBRL(summary.netProfit)} (${summary.netMarginPct.toFixed(1)}%)
- Estoque Atual (a custo): ${formatBRL(summary.inventoryCostValue)} | Potencial de Venda: ${formatBRL(summary.inventoryRetailValue)}
- Produtos com estoque baixo: ${summary.lowStockCount} | Produtos esgotados: ${summary.outOfStockCount}

DESPESAS POR CATEGORIA:
${summary.expensesByCategory.map((e) => `- ${e.category}: ${formatBRL(e.amount)} (${e.pct.toFixed(1)}%)`).join('\n') || 'Nenhuma despesa lançada.'}

PRODUTOS:
${productMetrics
  .map(
    (pm) =>
      `- ${pm.product.name}: estoque=${pm.product.stockQty} (mín=${pm.product.minStock}), custo=${formatBRL(pm.product.avgCost)}, venda=${formatBRL(pm.product.salePrice)}, margem=${pm.marginPct.toFixed(1)}%, vendidos=${pm.soldQty}, lucroRealizado=${formatBRL(pm.realizedProfit)}`
  )
  .join('\n') || 'Nenhum produto cadastrado.'}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'Você é um CFO e especialista em gestão de estoque. Produza uma análise executiva direta, baseada estritamente nos números fornecidos, sem inventar dados.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: {
            type: Type.STRING,
            description: 'Título curto resumindo a saúde financeira e de estoque atual.',
          },
          summary: {
            type: Type.STRING,
            description: 'Parágrafo conciso (2-3 frases) com o panorama geral do balanço.',
          },
          highlights: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 a 3 pontos positivos (produtos campeões de margem, caixa, etc.).',
          },
          risks: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 a 3 alertas ou gargalos (ruptura de estoque, margens apertadas, despesas altas).',
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 a 3 ações práticas recomendadas para o próximo passo.',
          },
        },
        required: ['headline', 'summary', 'highlights', 'risks', 'recommendations'],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as Omit<ExecutiveAnalysis, 'generatedAt'>;
  return {
    headline: parsed.headline || 'Diagnóstico Financeiro e de Estoque',
    summary: parsed.summary || '',
    highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
    risks: Array.isArray(parsed.risks) ? parsed.risks : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    generatedAt: new Date().toISOString(),
  };
}
