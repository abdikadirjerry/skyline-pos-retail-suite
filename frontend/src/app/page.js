'use client';

import { useEffect, useState, useCallback } from 'react';
import { posApi } from '../lib/posApi';
import { Sidebar, TopHeader, StatsOverview } from '../components/LayoutShell';
import PosTerminalView from '../components/PosTerminalView';
import {
  ReceiptsView,
  CashDrawerView,
  ReturnsView,
  DailyReportsView,
} from '../components/OperationsViews';

export default function PosControlPlanePage() {
  const [activeTab, setActiveTab] = useState('terminal');
  const [storageMode, setStorageMode] = useState('connecting');
  const [products, setProducts] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [returns, setReturns] = useState([]);
  const [cashData, setCashData] = useState(null);
  const [report, setReport] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [healthRes, prodRes, recRes, retRes, cashRes, repRes] = await Promise.all([
        posApi.getHealth(),
        posApi.getProducts(),
        posApi.getReceipts(),
        posApi.getReturns(),
        posApi.getCashDrawer(),
        posApi.getDailyReport(),
      ]);
      setStorageMode(healthRes.storageMode);
      setProducts(prodRes.products || []);
      setReceipts(recRes.receipts || []);
      setReturns(retRes.returns || []);
      setCashData(cashRes);
      setReport(repRes.report);
    } catch (err) {
      console.error('POS API sync error:', err);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div className="flex min-h-screen bg-[#f4f8fc]">
      <Sidebar activeTab={activeTab} onSelectTab={setActiveTab} storageMode={storageMode} />

      <div className="flex flex-1 flex-col">
        <TopHeader activeTab={activeTab} onQuickNewSale={() => setActiveTab('terminal')} />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-6 py-6 lg:px-8">
          <StatsOverview report={report} />

          {activeTab === 'terminal' && (
            <PosTerminalView
              products={products}
              onSaleCompleted={loadAll}
              onProductAdded={loadAll}
            />
          )}

          {activeTab === 'receipts' && <ReceiptsView receipts={receipts} />}

          {activeTab === 'cash' && <CashDrawerView cashData={cashData} onRefresh={loadAll} />}

          {activeTab === 'returns' && (
            <ReturnsView receipts={receipts} returns={returns} onRefresh={loadAll} />
          )}

          {activeTab === 'reports' && <DailyReportsView report={report} />}
        </main>
      </div>
    </div>
  );
}
