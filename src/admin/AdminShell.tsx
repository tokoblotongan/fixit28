import React, { useEffect, useState } from 'react';
import { AdminRoute } from './adminTypes';
import { DashboardPage } from './pages/DashboardPage';
import { KeuanganPage } from './pages/KeuanganPage';
import { PesananPage } from './pages/PesananPage';
import { TukangPage } from './pages/TukangPage';

interface AdminShellProps {
  adminName: string;
  onLogout: () => Promise<void> | void;
}

function parseHashRoute(): AdminRoute {
  const rawHash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  const pathOnly = rawHash.split('?')[0];
  if (pathOnly === 'admin/pesanan') return 'pesanan';
  if (pathOnly === 'admin/keuangan') return 'keuangan';
  if (pathOnly === 'admin/tukang') return 'tukang';
  return 'ringkasan';
}

const NAV_ITEMS: { id: AdminRoute; label: string; hash: string }[] = [
  { id: 'ringkasan', label: 'Ringkasan', hash: '#/admin/ringkasan' },
  { id: 'pesanan', label: 'Pesanan', hash: '#/admin/pesanan' },
  { id: 'keuangan', label: 'Keuangan', hash: '#/admin/keuangan' },
  { id: 'tukang', label: 'Tukang', hash: '#/admin/tukang' },
];

export const AdminShell: React.FC<AdminShellProps> = ({
  adminName,
  onLogout,
}) => {
  const [route, setRoute] = useState<AdminRoute>(parseHashRoute);

  useEffect(() => {
    if (!window.location.hash || !window.location.hash.startsWith('#/admin/')) {
      window.location.hash = '#/admin/ringkasan';
    }
    const onHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = (target: AdminRoute, hash: string) => {
    window.location.hash = hash;
    setRoute(target);
  };

  return (
    <div className="min-h-screen bg-[#F4F7FC] text-[#12213F] flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-[#E1E8F5] flex flex-col shrink-0">
        <div className="px-5 py-4 border-b border-[#E1E8F5] flex items-center justify-between md:justify-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1A56DB] text-white font-extrabold flex items-center justify-center text-sm shrink-0">
            F28
          </div>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-extrabold text-base tracking-tight text-[#12213F]">
              Fixit28
            </span>
            <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-blue-50 text-[#1A56DB]">
              Admin
            </span>
          </div>
        </div>

        <nav className="p-3 flex md:flex-col gap-1.5 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id, item.hash)}
                className={`px-4 py-2.5 rounded-xl text-sm font-semibold text-left transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1A56DB] text-white shadow-sm'
                    : 'text-[#5B6B8C] hover:bg-[#F4F7FC] hover:text-[#12213F]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#E1E8F5] px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="text-xs text-[#5B6B8C] truncate">
            Panel Kendali Operasional ·{' '}
            <strong className="text-[#12213F]">Salatiga</strong>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-sm font-semibold text-[#12213F] whitespace-nowrap">
              {adminName}
            </span>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="btn-secondary min-h-10 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Keluar
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 md:p-8 max-w-7xl w-full mx-auto">
          {route === 'ringkasan' && <DashboardPage />}
          {route === 'pesanan' && <PesananPage />}
          {route === 'keuangan' && <KeuanganPage />}
          {route === 'tukang' && <TukangPage />}
        </main>
      </div>
    </div>
  );
};

export default AdminShell;
