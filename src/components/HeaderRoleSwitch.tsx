import React from 'react';
import { StorePartner } from '../types/fixitTypes';

export type AppRoleMode = 'customer' | 'admin_tukang';

export interface HeaderRoleSwitchProps {
  activeRole: AppRoleMode;
  activeStore: StorePartner;
  activeOrderCount: number;
  onChangeRole: (role: AppRoleMode) => void;
}

export const HeaderRoleSwitch: React.FC<HeaderRoleSwitchProps> = ({
  activeRole,
  activeStore,
  activeOrderCount,
  onChangeRole,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B1120]/85 text-slate-100 shadow-lg shadow-black/30 backdrop-blur-xl">
      <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        {/* Identitas Brand & Hub Toko */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-lg font-black text-slate-950 shadow-md shadow-amber-500/20">
              F28
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-slate-100">
                  Fixit<span className="text-amber-400">28</span>
                </h1>
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Radius Maks. {activeStore.radiusKm} km
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Hub Aktif:{' '}
                <span className="font-semibold text-slate-200">
                  {activeStore.name}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Switch Cepat Role */}
        <div className="flex rounded-xl border border-white/10 bg-[#131C31] p-1 shadow-inner">
          <button
            type="button"
            onClick={() => onChangeRole('customer')}
            className={`flex-1 rounded-lg px-3.5 py-2 text-xs font-bold transition-all sm:flex-none ${
              activeRole === 'customer'
                ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/25'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
            }`}
          >
            Mode Pelanggan
          </button>

          <button
            type="button"
            onClick={() => onChangeRole('admin_tukang')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-all sm:flex-none ${
              activeRole === 'admin_tukang'
                ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/25'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
            }`}
          >
            <span>Mode Tukang & Admin Toko</span>
            {activeOrderCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                  activeRole === 'admin_tukang'
                    ? 'bg-slate-950 text-amber-400'
                    : 'bg-amber-500 text-slate-950'
                }`}
              >
                {activeOrderCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
