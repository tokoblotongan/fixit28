import { Wrench } from 'lucide-react';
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
  activeOrderCount,
  onChangeRole,
}) => {
  const isAdmin = activeRole === 'admin_tukang';

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-ink shadow-xs">
            <Wrench className="h-5 w-5" strokeWidth={2.4} />
          </div>
          <span className="truncate text-lg font-extrabold tracking-tight text-ink">
            Fixit<span className="text-brand">28</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => onChangeRole(isAdmin ? 'customer' : 'admin_tukang')}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand transition hover:border-brand hover:bg-brand hover:text-white"
        >
          <span>{isAdmin ? 'Ke pemesanan' : 'Tukang / Admin'}</span>
          {!isAdmin && activeOrderCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-extrabold text-white">
              {activeOrderCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
};
