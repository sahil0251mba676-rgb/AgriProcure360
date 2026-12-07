/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Database,
  Users,
  ShoppingCart,
  ClipboardCheck,
  Boxes,
  Warehouse,
  Truck,
  Factory,
  TrendingUp,
  Landmark,
  BarChart3,
  ShieldCheck,
  Bot,
  LogOut,
  Menu,
  X,
  Sprout,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { ErpUser } from './shared/types.ts';
import { apiRequest, setAuthToken, type ErpSnapshot } from './lib/api.ts';
import { LoginScreen } from './components/LoginScreen.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { AgriBotDrawer } from './components/AgriBotDrawer.tsx';
import { MasterDataAndFarmersModule } from './components/modules/MasterDataAndFarmersModule.tsx';
import { ProcurementAndQualityModule } from './components/modules/ProcurementAndQualityModule.tsx';
import { InventoryAndWarehouseModule } from './components/modules/InventoryAndWarehouseModule.tsx';
import { LogisticsAndProductionModule } from './components/modules/LogisticsAndProductionModule.tsx';
import { SalesAndFinanceModule } from './components/modules/SalesAndFinanceModule.tsx';
import { ReportsModule, AdminAndAuditModule } from './components/modules/ReportsAndAdminModule.tsx';
import { PrimaryButton } from './components/FioriPrimitives.tsx';

type NavModuleId =
  | 'dashboard'
  | 'master_data'
  | 'farmers'
  | 'procurement'
  | 'quality'
  | 'inventory'
  | 'warehouse'
  | 'logistics'
  | 'production'
  | 'sales'
  | 'finance'
  | 'reports'
  | 'audit';

const NAV_ITEMS: { id: NavModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'master_data', label: 'Master Data', icon: Database },
  { id: 'farmers', label: 'Farmer Management', icon: Users },
  { id: 'procurement', label: 'Procurement', icon: ShoppingCart },
  { id: 'quality', label: 'Quality Lab', icon: ClipboardCheck },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'warehouse', label: 'Warehouses', icon: Warehouse },
  { id: 'logistics', label: 'Logistics', icon: Truck },
  { id: 'production', label: 'Production', icon: Factory },
  { id: 'sales', label: 'Sales & Orders', icon: TrendingUp },
  { id: 'finance', label: 'Finance & GL', icon: Landmark },
  { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'audit', label: 'Users & Audit Logs', icon: ShieldCheck },
];

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [currentUser, setCurrentUser] = useState<ErpUser | null>(null);
  const [erpData, setErpData] = useState<ErpSnapshot | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [activeModule, setActiveModule] = useState<NavModuleId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [agriBotOpen, setAgriBotOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const notify = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 4500);
  }, []);

  useEffect(() => {
    apiRequest<{ needsInitialSetup: boolean }>('/api/auth/status')
      .then((res) => {
        setNeedsInitialSetup(res.needsInitialSetup);
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  const refreshErp = useCallback(async () => {
    setLoadingData(true);
    try {
      const snap = await apiRequest<ErpSnapshot>('/api/erp/bootstrap');
      setErpData(snap);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load ERP data', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  useEffect(() => {
    if (currentUser) {
      refreshErp();
    }
  }, [currentUser, refreshErp]);

  function handleSignOut() {
    setAuthToken(null);
    setCurrentUser(null);
    setErpData(null);
    setAgriBotOpen(false);
  }

  function handleNavigate(mod: string) {
    setActiveModule(mod as NavModuleId);
    setMobileMenuOpen(false);
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F5F7F5] flex items-center justify-center text-xs text-slate-600">
        Initializing AgriProcure 360...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginScreen
        needsInitialSetup={needsInitialSetup}
        onAuthenticated={(user) => {
          setNeedsInitialSetup(false);
          setCurrentUser(user);
        }}
      />
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeModule);

  return (
    <div className="min-h-screen bg-[#F5F7F5] text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left-side SAP Fiori Navigation Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-white border-r border-[#DDE3DD] flex flex-col transition-transform duration-150 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-14 px-5 border-b border-[#DDE3DD] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-[#156134] flex items-center justify-center">
              <Sprout className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
              AgriProcure 360
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#F0F7F2] text-[#156134] font-semibold'
                    : 'text-slate-600 hover:bg-[#F5F7F5] hover:text-slate-900 font-medium'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#156134]' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-[#DDE3DD] bg-[#FAFBF9] text-xs space-y-2 shrink-0">
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 truncate">{currentUser.fullName}</div>
            <div className="text-[11px] font-mono text-[#156134] truncate">{currentUser.role}</div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-[#CDD6CD] hover:bg-slate-50 rounded-md cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-[#DDE3DD] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
              <span className="font-medium text-slate-800">AgriProcure 360</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[#156134] truncate">{activeNav?.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500">
              INR · FY 2026-27
            </span>
            <PrimaryButton onClick={() => setAgriBotOpen(true)}>
              <Bot className="w-3.5 h-3.5" />
              <span>AgriBot AI</span>
            </PrimaryButton>
          </div>
        </header>

        {toast && (
          <div
            className={`mx-4 sm:mx-6 mt-4 px-4 py-2.5 rounded-md border text-xs flex items-center justify-between gap-3 ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-[#F0F7F2] border-[#C6DFCD] text-[#156134]'
            }`}
          >
            <div className="flex items-center gap-2 font-medium">
              {toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.msg}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {!erpData || (loadingData && !erpData) ? (
            <div className="space-y-4">
              <div className="h-10 bg-white border border-[#DDE3DD] rounded-lg animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 bg-white border border-[#DDE3DD] rounded-lg animate-pulse" />
                ))}
              </div>
            </div>
          ) : (
            <>
              {activeModule === 'dashboard' && (
                <DashboardView
                  data={erpData}
                  onNavigate={handleNavigate}
                  onOpenAgriBot={() => setAgriBotOpen(true)}
                />
              )}
              {activeModule === 'master_data' && (
                <MasterDataAndFarmersModule
                  key="master_data"
                  data={erpData}
                  initialTab="vendors"
                  onRefresh={refreshErp}
                  onNotify={notify}
                />
              )}
              {activeModule === 'farmers' && (
                <MasterDataAndFarmersModule
                  key="farmers"
                  data={erpData}
                  initialTab="farmers"
                  onRefresh={refreshErp}
                  onNotify={notify}
                />
              )}
              {activeModule === 'procurement' && (
                <ProcurementAndQualityModule
                  key="procurement"
                  data={erpData}
                  initialTab="orders"
                  onRefresh={refreshErp}
                  onNotify={notify}
                />
              )}
              {activeModule === 'quality' && (
                <ProcurementAndQualityModule
                  key="quality"
                  data={erpData}
                  initialTab="quality"
                  onRefresh={refreshErp}
                  onNotify={notify}
                />
              )}
              {activeModule === 'inventory' && (
                <InventoryAndWarehouseModule
                  key="inventory"
                  data={erpData}
                  initialTab="overview"
                  onRefresh={refreshErp}
                  onNotify={notify}
                />
              )}
              {activeModule === 'warehouse' && (
                <InventoryAndWarehouseModule
                  key="warehouse"
                  data={erpData}
                  initialTab="warehouses"
                  onRefresh={refreshErp}
                  onNotify={notify}
                />
              )}
              {activeModule === 'logistics' && (
                <LogisticsAndProductionModule
                  key="logistics"
                  data={erpData}
                  initialTab="shipments"
                  onRefresh={refreshErp}
                  onNotify={notify}
                />
              )}
              {activeModule === 'production' && (
                <LogisticsAndProductionModule
                  key="production"
                  data={erpData}
                  initialTab="production"
                  onRefresh={refreshErp}
                  onNotify={notify}
                />
              )}
              {activeModule === 'sales' && (
                <SalesAndFinanceModule
                  key="sales"
                  data={erpData}
                  initialTab="sales"
                  onRefresh={refreshErp}
                  onNotify={notify}
                />
              )}
              {activeModule === 'finance' && (
                <SalesAndFinanceModule
                  key="finance"
                  data={erpData}
                  initialTab="payables"
                  onRefresh={refreshErp}
                  onNotify={notify}
                />
              )}
              {activeModule === 'reports' && <ReportsModule data={erpData} />}
              {activeModule === 'audit' && (
                <AdminAndAuditModule
                  data={erpData}
                  currentUser={currentUser}
                  onRefresh={refreshErp}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      <AgriBotDrawer open={agriBotOpen} onClose={() => setAgriBotOpen(false)} />
    </div>
  );
}
