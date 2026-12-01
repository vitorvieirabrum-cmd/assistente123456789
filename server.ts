import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { todayISO } from './src/lib/accounting';
import type { ChatMessage, Product, Transaction } from './src/types';
import { generateExecutiveBalanceAnalysis, processChatWithAI } from './server/gemini';
import {
  applyAiOperations,
  buildStateResponse,
  loadState,
  resetStore,
  saveState,
  seedExampleStore,
  undoOperationBatch,
} from './server/store';

function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Get full workspace state + computed metrics
  app.get('/api/state', (_req, res) => {
    const state = loadState();
    res.json(buildStateResponse(state));
  });

  // Conversational AI financial & inventory handler
  app.post('/api/chat', async (req, res) => {
    try {
      const { message, imageBase64, imageMimeType } = req.body as {
        message?: string;
        imageBase64?: string;
        imageMimeType?: string;
      };

      if (!message?.trim() && !imageBase64) {
        res.status(400).json({ error: 'Envie uma mensagem ou uma imagem para o assistente.' });
        return;
      }

      const state = loadState();
      const userMsg: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        content: message?.trim() || 'Enviei uma imagem de comprovante/nota.',
        createdAt: new Date().toISOString(),
        imagePreview:
          imageBase64 && imageMimeType
            ? `data:${imageMimeType};base64,${imageBase64}`
            : undefined,
      };

      const aiResult = await processChatWithAI({
        message: message ?? '',
        imageBase64,
        imageMimeType,
        state,
      });

      const batchId = createId('batch');
      const executedSummaries = applyAiOperations(state, aiResult.operations, batchId);

      const assistantMsg: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        content: aiResult.reply,
        createdAt: new Date().toISOString(),
        operations: executedSummaries.length > 0 ? executedSummaries : undefined,
        batchId: executedSummaries.length > 0 ? batchId : undefined,
      };

      state.messages.push(userMsg, assistantMsg);
      saveState(state);

      res.json({
        assistantMessage: assistantMsg,
        ...buildStateResponse(state),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao processar mensagem com a IA.';
      console.error('[/api/chat error]', err);
      res.status(500).json({ error: msg });
    }
  });

  // Undo an AI-applied batch of operations
  app.post('/api/undo/:batchId', (req, res) => {
    const { batchId } = req.params;
    const state = loadState();
    const ok = undoOperationBatch(state, batchId);
    if (!ok) {
      res.status(404).json({ error: 'Lote não encontrado ou já desfeito.' });
      return;
    }
    saveState(state);
    res.json(buildStateResponse(state));
  });

  // Manual product creation
  app.post('/api/products', (req, res) => {
    const body = req.body as Partial<Product>;
    if (!body.name?.trim()) {
      res.status(400).json({ error: 'Nome do produto é obrigatório.' });
      return;
    }
    const state = loadState();
    const newProduct: Product = {
      id: createId('prod'),
      name: body.name.trim(),
      category: body.category?.trim() || 'Geral',
      stockQty: Math.max(0, Number(body.stockQty ?? 0)),
      minStock: Math.max(0, Number(body.minStock ?? 5)),
      avgCost: Math.max(0, Number(body.avgCost ?? 0)),
      salePrice: Math.max(0, Number(body.salePrice ?? 0)),
      updatedAt: new Date().toISOString(),
    };
    state.products.push(newProduct);
    saveState(state);
    res.status(201).json(buildStateResponse(state));
  });

  // Manual product update
  app.patch('/api/products/:id', (req, res) => {
    const { id } = req.params;
    const body = req.body as Partial<Product>;
    const state = loadState();
    const prod = state.products.find((p) => p.id === id);
    if (!prod) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    if (body.name?.trim()) prod.name = body.name.trim();
    if (body.category?.trim()) prod.category = body.category.trim();
    if (body.stockQty !== undefined) prod.stockQty = Math.max(0, Number(body.stockQty));
    if (body.minStock !== undefined) prod.minStock = Math.max(0, Number(body.minStock));
    if (body.avgCost !== undefined) prod.avgCost = Math.max(0, Number(body.avgCost));
    if (body.salePrice !== undefined) prod.salePrice = Math.max(0, Number(body.salePrice));
    prod.updatedAt = new Date().toISOString();

    saveState(state);
    res.json(buildStateResponse(state));
  });

  // Delete product
  app.delete('/api/products/:id', (req, res) => {
    const { id } = req.params;
    const state = loadState();
    state.products = state.products.filter((p) => p.id !== id);
    saveState(state);
    res.json(buildStateResponse(state));
  });

  // Manual transaction creation
  app.post('/api/transactions', (req, res) => {
    const body = req.body as {
      type: Transaction['type'];
      description: string;
      category?: string;
      productId?: string;
      productName?: string;
      quantity?: number;
      unitPrice?: number;
      unitCost?: number;
      totalAmount?: number;
      paymentMethod?: string;
      date?: string;
    };

    if (!body.type || !body.description?.trim()) {
      res.status(400).json({ error: 'Tipo e descrição são obrigatórios.' });
      return;
    }

    const state = loadState();
    const now = new Date().toISOString();
    const txDate = body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : todayISO();
    const qty = Math.max(0, Number(body.quantity ?? 0));

    let product = body.productId
      ? state.products.find((p) => p.id === body.productId)
      : body.productName
      ? state.products.find(
          (p) => p.name.trim().toLowerCase() === body.productName!.trim().toLowerCase()
        )
      : undefined;

    let totalAmount = Math.max(0, Number(body.totalAmount ?? 0));
    let cogs: number | undefined;
    let unitCost = body.unitCost !== undefined ? Math.max(0, Number(body.unitCost)) : undefined;
    let unitPrice = body.unitPrice !== undefined ? Math.max(0, Number(body.unitPrice)) : undefined;

    if (body.type === 'purchase' && (product || body.productName?.trim())) {
      const effectiveQty = qty > 0 ? qty : 1;
      const effectiveUnitCost =
        unitCost !== undefined && unitCost > 0
          ? unitCost
          : totalAmount > 0
          ? totalAmount / effectiveQty
          : 0;
      totalAmount = totalAmount > 0 ? totalAmount : effectiveQty * effectiveUnitCost;
      unitCost = effectiveUnitCost;

      if (!product) {
        product = {
          id: createId('prod'),
          name: body.productName!.trim(),
          category: body.category?.trim() || 'Geral',
          stockQty: effectiveQty,
          minStock: 5,
          avgCost: effectiveUnitCost,
          salePrice: unitPrice ?? 0,
          updatedAt: now,
        };
        state.products.push(product);
      } else {
        const oldStock = Math.max(0, product.stockQty);
        if (effectiveUnitCost > 0) {
          product.avgCost =
            (oldStock * product.avgCost + effectiveQty * effectiveUnitCost) /
            (oldStock + effectiveQty);
        }
        product.stockQty += effectiveQty;
        if (unitPrice && unitPrice > 0) product.salePrice = unitPrice;
        product.updatedAt = now;
      }
    } else if (body.type === 'sale' && product) {
      const effectiveQty = qty > 0 ? qty : 1;
      const effectiveUnitPrice =
        unitPrice !== undefined && unitPrice > 0
          ? unitPrice
          : totalAmount > 0
          ? totalAmount / effectiveQty
          : product.salePrice;
      totalAmount = totalAmount > 0 ? totalAmount : effectiveQty * effectiveUnitPrice;
      unitPrice = effectiveUnitPrice;
      unitCost = product.avgCost;
      cogs = effectiveQty * product.avgCost;
      product.stockQty = Math.max(0, product.stockQty - effectiveQty);
      product.updatedAt = now;
    }

    const tx: Transaction = {
      id: createId('tx'),
      date: txDate,
      createdAt: now,
      type: body.type,
      description: body.description.trim(),
      category: body.category?.trim() || product?.category || 'Geral',
      productId: product?.id,
      productName: product?.name || body.productName,
      quantity: qty > 0 ? qty : undefined,
      unitPrice,
      unitCost,
      totalAmount,
      cogs,
      paymentMethod: body.paymentMethod,
    };

    state.transactions.unshift(tx);
    saveState(state);
    res.status(201).json(buildStateResponse(state));
  });

  // Delete transaction
  app.delete('/api/transactions/:id', (req, res) => {
    const { id } = req.params;
    const state = loadState();
    const tx = state.transactions.find((t) => t.id === id);
    if (!tx) {
      res.status(404).json({ error: 'Movimentação não encontrada.' });
      return;
    }
    if (tx.productId && tx.quantity) {
      const prod = state.products.find((p) => p.id === tx.productId);
      if (prod) {
        if (tx.type === 'sale') {
          prod.stockQty += tx.quantity;
        } else if (tx.type === 'purchase') {
          prod.stockQty = Math.max(0, prod.stockQty - tx.quantity);
        }
        prod.updatedAt = new Date().toISOString();
      }
    }
    state.transactions = state.transactions.filter((t) => t.id !== id);
    saveState(state);
    res.json(buildStateResponse(state));
  });

  // Generate Executive Balance Sheet Analysis with AI
  app.post('/api/analysis', async (_req, res) => {
    try {
      const state = loadState();
      const analysis = await generateExecutiveBalanceAnalysis(state);
      res.json(analysis);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao gerar diagnóstico executivo.';
      console.error('[/api/analysis error]', err);
      res.status(500).json({ error: msg });
    }
  });

  // Load sample retail business data
  app.post('/api/demo/seed', (_req, res) => {
    const state = seedExampleStore();
    res.json(buildStateResponse(state));
  });

  // Reset all data
  app.post('/api/reset', (_req, res) => {
    const state = resetStore();
    res.json(buildStateResponse(state));
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ContaClara server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
