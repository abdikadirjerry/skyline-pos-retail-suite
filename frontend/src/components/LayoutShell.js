'use client';

import {
  ShoppingCart,
  Receipt,
  Vault,
  RotateCcw,
  BarChart3,
  Store,
  Database,
  Bell,
  UserCircle2,
  DollarSign,
  TrendingUp,
  PackageCheck,
  Wallet,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'terminal', label: 'POS Terminal', icon: ShoppingCart, badge: 'Live' },
  { id: 'receipts', label: 'Receipts & Orders', icon: Receipt },
  { id: 'cash', label: 'Cash Management', icon: Vault },
  { id: 'returns', label: 'Returns & Refunds', icon: RotateCcw },
  { id: 'reports', label: 'Daily Z-Reports', icon: BarChart3 },
];

export function Sidebar({ activeTab, onSelectTab, storageMode }) {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-sky-100 bg-white">
      <div className="flex items-center gap-3 border-b border-sky-100 px-6 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 text-white shadow-sm shadow-sky-200">
          <Store className="h-5 w-5" />
        </div>
        <div>
          <span className="block text-base font-bold tracking-tight text-slate-900">
            Skyline<span className="text-sky-600">POS</span>
          </span>
          <span className="block text-xs font-medium text-sky-600">Retail Register #01</span>
        </div>
      </div>

      <nav className="flex-1 space-y-1.5 px-3 py-5">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Point of Sale Modules
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                active
                  ? 'bg-sky-500 text-white shadow-sm shadow-sky-200'
                  : 'text-slate-600 hover:bg-sky-50 hover:text-sky-700'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-sky-600'}`} />
                {item.label}
              </span>
              {item.badge && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    active ? 'bg-white/20 text-white' : 'bg-sky-100 text-sky-700'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-sky-100 p-4">
        <div className="rounded-xl border border-sky-100 bg-sky-50/70 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-900">
            <Database className="h-3.5 w-3.5 text-sky-600" />
            <span>Database Sync</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-600">
            Storage:{' '}
            <span className="font-semibold uppercase text-sky-700">
              {storageMode || 'connecting...'}
            </span>
          </p>
        </div>
      </div>
    </aside>
  );
}

export function TopHeader({ activeTab, onQuickNewSale }) {
  const titles = {
    terminal: { title: 'Point of Sale Terminal', subtitle: 'Process walk-in checkouts, apply discounts, and print receipts' },
    receipts: { title: 'Receipts & Transaction Log', subtitle: 'Inspect itemized customer receipts and reprint copies' },
    cash: { title: 'Cash Drawer & Shift Control', subtitle: 'Manage opening float, safe drops, pay-outs, and drawer reconciliation' },
    returns: { title: 'Returns & Refunds Desk', subtitle: 'Issue full or partial receipt refunds and auto-restock inventory' },
    reports: { title: 'Daily Z-Report & Analytics', subtitle: 'End-of-day gross revenue, tax liability, discounts, and tender summary' },
  };

  const current = titles[activeTab] || titles.terminal;

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between border-b border-sky-100 bg-white/95 px-8 py-4 backdrop-blur">
      <div>
        <h1 className="text-xl font-bold text-slate-900">{current.title}</h1>
        <p className="text-xs text-slate-500">{current.subtitle}</p>
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onQuickNewSale}
          className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-sky-200 transition hover:bg-sky-600"
        >
          + New Checkout
        </button>

        <button
          type="button"
          aria-label="Notifications"
          className="relative rounded-xl border border-sky-100 bg-sky-50/60 p-2 text-sky-700 hover:bg-sky-100"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-sky-500" />
        </button>

        <div className="flex items-center gap-2.5 rounded-xl border border-sky-100 bg-white px-3 py-1.5">
          <UserCircle2 className="h-6 w-6 text-sky-600" />
          <div className="text-left">
            <p className="text-xs font-semibold text-slate-800">Abdikadir</p>
            <p className="text-[10px] text-sky-600">Shift Lead • Open</p>
          </div>
        </div>
      </div>
    </header>
  );
}

export function StatsOverview({ report }) {
  const stats = [
    {
      label: 'Net Daily Sales',
      value: `$${(report?.netSales ?? 0).toFixed(2)}`,
      sub: `${report?.transactionCount ?? 0} completed orders`,
      icon: DollarSign,
    },
    {
      label: 'Expected Cash Drawer',
      value: `$${(report?.cashDrawer?.expectedDrawerCash ?? 0).toFixed(2)}`,
      sub: `Float $${(report?.cashDrawer?.openingFloat ?? 0).toFixed(2)}`,
      icon: Wallet,
    },
    {
      label: 'Discounts Granted',
      value: `$${(report?.totalDiscounts ?? 0).toFixed(2)}`,
      sub: `Tax collected $${(report?.totalTax ?? 0).toFixed(2)}`,
      icon: TrendingUp,
    },
    {
      label: 'Refunds Issued',
      value: `$${(report?.totalRefunds ?? 0).toFixed(2)}`,
      sub: `${report?.lowStockCount ?? 0} low-stock SKUs`,
      icon: PackageCheck,
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.label}
            className="flex items-center justify-between rounded-2xl border border-sky-100 bg-white p-5 shadow-xs"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">{item.label}</p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900">{item.value}</p>
              <p className="mt-1 text-xs font-medium text-sky-600">{item.sub}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
              <Icon className="h-6 w-6" />
            </div>
          </div>
        );
      })}
    </section>
  );
}
