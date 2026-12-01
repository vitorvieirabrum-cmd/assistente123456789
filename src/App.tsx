import { useCallback, useEffect, useState } from 'react';
import { BalanceSheetView } from './components/BalanceSheetView';
import { ChatCopilot } from './components/ChatCopilot';
import { InventoryView } from './components/InventoryView';
import { KpiStrip } from './components/KpiStrip';
import { ManualEntryModal } from './components/ManualEntryModal';
import { OverviewView } from './components/OverviewView';
import { TopBar } from './components/TopBar';
import { TransactionsView } from './components/TransactionsView';
import { computeFinancialSummary } from './lib/accounting';
import type {
  ExecutiveAnalysis,
  NavTab,
  Product,
  StateResponse,
  TransactionType,
} from './types';

const EMPTY_SUMMARY = computeFinancialSummary([], []);

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [data, setData] = useState<StateResponse>({
    state: { products: [], transactions: [], messages: [] },
    summary: EMPTY_SUMMARY,
    productMetrics: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ExecutiveAnalysis | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'transaction' | 'product'>('transaction');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Falha ao carregar os dados.');
      const json = (await res.json()) as StateResponse;
      setData(json);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  async function handleSendMessage(
    text: string,
    image?: { base64: string; mimeType: string; previewUrl: string }
  ) {
    setIsSendingChat(true);
    setChatError(null);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          imageBase64: image?.base64,
          imageMimeType: image?.mimeType,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Erro ao conversar com o assistente.');
      }
      setData({
        state: json.state,
        summary: json.summary,
        productMetrics: json.productMetrics,
      });
    } catch (err: unknown) {
      setChatError(
        err instanceof Error ? err.message : 'Erro ao processar sua mensagem.'
      );
    } finally {
      setIsSendingChat(false);
    }
  }

  async function handleUndoBatch(batchId: string) {
    const res = await fetch(`/api/undo/${encodeURIComponent(batchId)}`, {
      method: 'POST',
    });
    if (res.ok) {
      const json = (await res.json()) as StateResponse;
      setData(json);
    }
  }

  async function handleSaveTransaction(payload: {
    type: TransactionType;
    description: string;
    category: string;
    productId?: string;
    productName?: string;
    quantity?: number;
    unitPrice?: number;
    unitCost?: number;
    totalAmount: number;
    paymentMethod?: string;
    date: string;
  }) {
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || 'Falha ao salvar movimentação.');
    }
    setData(json as StateResponse);
  }

  async function handleSaveProduct(
    payload: {
      name: string;
      category: string;
      stockQty: number;
      minStock: number;
      avgCost: number;
      salePrice: number;
    },
    editingId?: string
  ) {
    const url = editingId ? `/api/products/${encodeURIComponent(editingId)}` : '/api/products';
    const method = editingId ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || 'Falha ao salvar produto.');
    }
    setData(json as StateResponse);
  }

  async function handleDeleteProduct(id: string) {
    const res = await fetch(`/api/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setData((await res.json()) as StateResponse);
    }
  }

  async function handleDeleteTransaction(id: string) {
    const res = await fetch(`/api/transactions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setData((await res.json()) as StateResponse);
    }
  }

  async function handleRequestAnalysis() {
    const res = await fetch('/api/analysis', { method: 'POST' });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || 'Erro ao gerar análise executiva.');
    }
    setAnalysis(json as ExecutiveAnalysis);
  }

  async function handleLoadExample() {
    const res = await fetch('/api/demo/seed', { method: 'POST' });
    if (res.ok) {
      setAnalysis(null);
      setData((await res.json()) as StateResponse);
    }
  }

  async function handleResetAll() {
    const res = await fetch('/api/reset', { method: 'POST' });
    if (res.ok) {
      setAnalysis(null);
      setData((await res.json()) as StateResponse);
    }
  }

  function openTransactionModal() {
    setEditingProduct(null);
    setModalMode('transaction');
    setModalOpen(true);
  }

  function openNewProductModal() {
    setEditingProduct(null);
    setModalMode('product');
    setModalOpen(true);
  }

  function openEditProductModal(product: Product) {
    setEditingProduct(product);
    setModalMode('product');
    setModalOpen(true);
  }

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onNewEntry={openTransactionModal}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-col lg:flex-row items-start gap-6">
          {/* Left Pane: AI Conversational Finance & Inventory Manager */}
          <div className="w-full lg:w-[420px] xl:w-[450px] shrink-0">
            <ChatCopilot
              messages={data.state.messages}
              isSending={isSendingChat}
              errorMsg={chatError}
              onSendMessage={handleSendMessage}
              onUndoBatch={handleUndoBatch}
              onDismissError={() => setChatError(null)}
            />
          </div>

          {/* Right Pane: Real-Time KPIs + Analytical Views */}
          <div className="flex-1 min-w-0 w-full space-y-6">
            <KpiStrip summary={data.summary} isLoading={isLoading} />

            {activeTab === 'overview' && (
              <OverviewView
                summary={data.summary}
                productMetrics={data.productMetrics}
                transactions={data.state.transactions}
                isLoading={isLoading}
                onNavigate={setActiveTab}
                onLoadExample={handleLoadExample}
                onNewEntry={openTransactionModal}
              />
            )}

            {activeTab === 'inventory' && (
              <InventoryView
                productMetrics={data.productMetrics}
                isLoading={isLoading}
                onAddProduct={openNewProductModal}
                onEditProduct={openEditProductModal}
                onDeleteProduct={handleDeleteProduct}
              />
            )}

            {activeTab === 'transactions' && (
              <TransactionsView
                transactions={data.state.transactions}
                isLoading={isLoading}
                onDeleteTransaction={handleDeleteTransaction}
                onNewEntry={openTransactionModal}
              />
            )}

            {activeTab === 'balance' && (
              <BalanceSheetView
                summary={data.summary}
                productMetrics={data.productMetrics}
                analysis={analysis}
                onRequestAnalysis={handleRequestAnalysis}
                onResetAll={handleResetAll}
              />
            )}
          </div>
        </div>
      </main>

      {modalOpen && (
        <ManualEntryModal
          isOpen={modalOpen}
          initialMode={modalMode}
          products={data.state.products}
          editingProduct={editingProduct}
          onClose={() => setModalOpen(false)}
          onSaveTransaction={handleSaveTransaction}
          onSaveProduct={handleSaveProduct}
        />
      )}
    </div>
  );
}
