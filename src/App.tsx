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
import { generateExecutiveBalanceAnalysis, processChatWithAI } from './lib/gemini';
import {
  addManualProduct,
  addManualTransaction,
  applyAiOperations,
  buildStateResponse,
  createId,
  deleteManualProduct,
  deleteManualTransaction,
  loadState,
  resetStore,
  saveState,
  seedExampleStore,
  undoOperationBatch,
  updateManualProduct,
} from './lib/store';
import type {
  ChatMessage,
  ExecutiveAnalysis,
  NavTab,
  Product,
  StateResponse,
  TransactionType,
} from './types';

const EMPTY_SUMMARY = computeFinancialSummary([], []);

const TAB_PATHS: Record<NavTab, string> = {
  overview: '/',
  inventory: '/mercadorias',
  transactions: '/movimentacoes',
  balance: '/balanco',
};

function getTabFromPath(pathname: string): NavTab {
  if (pathname === '/mercadorias') return 'inventory';
  if (pathname === '/movimentacoes') return 'transactions';
  if (pathname === '/balanco') return 'balance';
  return 'overview';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(() =>
    getTabFromPath(window.location.pathname)
  );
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

  const refreshFromStorage = useCallback(() => {
    const state = loadState();
    setData(buildStateResponse(state));
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refreshFromStorage();
  }, [refreshFromStorage]);

  useEffect(() => {
    const onPopState = () => {
      setActiveTab(getTabFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function handleSelectTab(tab: NavTab) {
    setActiveTab(tab);
    const targetPath = TAB_PATHS[tab];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }

  async function handleSendMessage(
    text: string,
    image?: { base64: string; mimeType: string; previewUrl: string }
  ) {
    setIsSendingChat(true);
    setChatError(null);
    try {
      const state = loadState();
      const userMsg: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        content: text.trim() || 'Enviei uma imagem de comprovante/nota.',
        createdAt: new Date().toISOString(),
        imagePreview: image?.previewUrl,
      };

      const aiResult = await processChatWithAI({
        message: text,
        imageBase64: image?.base64,
        imageMimeType: image?.mimeType,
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
      setData(buildStateResponse(state));
    } catch (err: unknown) {
      setChatError(
        err instanceof Error ? err.message : 'Erro ao processar sua mensagem com a IA.'
      );
    } finally {
      setIsSendingChat(false);
    }
  }

  async function handleUndoBatch(batchId: string) {
    const state = loadState();
    const ok = undoOperationBatch(state, batchId);
    if (ok) {
      saveState(state);
      setData(buildStateResponse(state));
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
    const state = loadState();
    const updated = addManualTransaction(state, payload);
    setData(buildStateResponse(updated));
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
    const state = loadState();
    const updated = editingId
      ? updateManualProduct(state, editingId, payload)
      : addManualProduct(state, payload);
    setData(buildStateResponse(updated));
  }

  async function handleDeleteProduct(id: string) {
    const state = loadState();
    const updated = deleteManualProduct(state, id);
    setData(buildStateResponse(updated));
  }

  async function handleDeleteTransaction(id: string) {
    const state = loadState();
    const updated = deleteManualTransaction(state, id);
    setData(buildStateResponse(updated));
  }

  async function handleRequestAnalysis() {
    const state = loadState();
    const result = await generateExecutiveBalanceAnalysis(state);
    setAnalysis(result);
  }

  async function handleLoadExample() {
    setAnalysis(null);
    const updated = seedExampleStore();
    setData(buildStateResponse(updated));
  }

  async function handleResetAll() {
    setAnalysis(null);
    const updated = resetStore();
    setData(buildStateResponse(updated));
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
        onSelectTab={handleSelectTab}
        onNewEntry={openTransactionModal}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-col lg:flex-row items-start gap-6">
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

          <div className="flex-1 min-w-0 w-full space-y-6">
            <KpiStrip summary={data.summary} isLoading={isLoading} />

            {activeTab === 'overview' && (
              <OverviewView
                summary={data.summary}
                productMetrics={data.productMetrics}
                transactions={data.state.transactions}
                isLoading={isLoading}
                onNavigate={handleSelectTab}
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
