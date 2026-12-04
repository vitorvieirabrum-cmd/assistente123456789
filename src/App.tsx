import { useCallback, useEffect, useState } from 'react';
import { BalanceSheetView } from './components/BalanceSheetView';
import { InventoryView } from './components/InventoryView';
import { KpiStrip } from './components/KpiStrip';
import { ManualEntryModal } from './components/ManualEntryModal';
import { OverviewView } from './components/OverviewView';
import { TopBar } from './components/TopBar';
import { TransactionsView } from './components/TransactionsView';
import { computeFinancialSummary } from './lib/accounting';
import {
  addManualProduct,
  addManualTransaction,
  buildStateResponse,
  deleteManualProduct,
  deleteManualTransaction,
  loadState,
  resetStore,
  seedExampleStore,
  updateManualProduct,
} from './lib/store';
import type { NavTab, Product, StateResponse, TransactionType } from './types';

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
    state: { products: [], transactions: [] },
    summary: EMPTY_SUMMARY,
    productMetrics: [],
  });
  const [isLoading, setIsLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'transaction' | 'product'>('transaction');
  const [modalTxType, setModalTxType] = useState<TransactionType>('sale');
  const [modalInitialProduct, setModalInitialProduct] = useState<Product | null>(null);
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

  function handleSaveTransaction(payload: {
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

  function handleSaveProduct(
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

  function handleDeleteProduct(id: string) {
    const state = loadState();
    const updated = deleteManualProduct(state, id);
    setData(buildStateResponse(updated));
  }

  function handleDeleteTransaction(id: string) {
    const state = loadState();
    const updated = deleteManualTransaction(state, id);
    setData(buildStateResponse(updated));
  }

  function handleLoadExample() {
    const updated = seedExampleStore();
    setData(buildStateResponse(updated));
  }

  function handleResetAll() {
    const updated = resetStore();
    setData(buildStateResponse(updated));
  }

  function openTransactionModal() {
    setEditingProduct(null);
    setModalInitialProduct(null);
    setModalTxType('sale');
    setModalMode('transaction');
    setModalOpen(true);
  }

  function openQuickSaleModal(product: Product) {
    setEditingProduct(null);
    setModalInitialProduct(product);
    setModalTxType('sale');
    setModalMode('transaction');
    setModalOpen(true);
  }

  function openNewProductModal() {
    setEditingProduct(null);
    setModalInitialProduct(null);
    setModalMode('product');
    setModalOpen(true);
  }

  function openEditProductModal(product: Product) {
    setEditingProduct(product);
    setModalInitialProduct(null);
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

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 pb-24 md:pb-8 space-y-4 sm:space-y-6">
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
            onQuickSale={openQuickSaleModal}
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
            onLoadExample={handleLoadExample}
            onResetAll={handleResetAll}
          />
        )}
      </main>

      {modalOpen && (
        <ManualEntryModal
          isOpen={modalOpen}
          initialMode={modalMode}
          initialTxType={modalTxType}
          initialProduct={modalInitialProduct}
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
