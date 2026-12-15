import { LogOut, RefreshCw, Wrench } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell } from './admin/AdminShell';
import { AuthScreen } from './components/AuthScreen';
import {
  ClientOrderDraft,
  ClientOrderForm,
} from './components/ClientOrderForm';
import { ClientTukangSelect } from './components/ClientTukangSelect';
import { TransactionHistoryPanel } from './components/TransactionHistoryPanel';
import { TukangOrderPanel } from './components/TukangOrderPanel';
import { TukangProfilePanel } from './components/TukangProfilePanel';
import { supabase } from './lib/supabase';
import type { OrderRow, ProfileRow } from './types/db';

export function App() {
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clientDraft, setClientDraft] = useState<ClientOrderDraft | null>(null);
  const [activeOrder, setActiveOrder] = useState<OrderRow | null>(null);
  const [klienTab, setKlienTab] = useState<'pesan' | 'riwayat'>('pesan');
  const [tukangTab, setTukangTab] = useState<'pesanan' | 'riwayat' | 'profil'>(
    'pesanan'
  );
  const [passwordRecovery, setPasswordRecovery] = useState(() =>
    typeof window !== 'undefined' &&
    window.location.hash.includes('type=recovery')
  );

  const loadProfile = useCallback(async (uid: string) => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('profiles')
      .select('id, role, nama, created_at')
      .eq('id', uid)
      .single();

    if (error) {
      setErrorMsg('Gagal memuat profil akun. Coba muat ulang.');
      setProfile(null);
    } else {
      const p = data as ProfileRow;
      setProfile(p);
      if (p.role === 'klien') {
        const { data: ord } = await supabase
          .from('orders')
          .select('*')
          .eq('klien', uid)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (ord) {
          const row = ord as OrderRow;
          const hasUnpaidVisitFee =
            row.status === 'dibatalkan' &&
            row.biaya_kunjungan > 0 &&
            !row.kunjungan_diterima;
          let isRestorable =
            hasUnpaidVisitFee ||
            !['dibatalkan', 'ditolak', 'kedaluwarsa'].includes(row.status);
          if (isRestorable && row.status === 'selesai' && row.klien_bayar) {
            const { data: rev } = await supabase
              .from('reviews')
              .select('id')
              .eq('order_id', row.id)
              .maybeSingle();
            isRestorable = !rev;
          }
          if (isRestorable) setActiveOrder(row);
        }
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const uid = data.session?.user.id ?? null;
      setUserId(uid);
      if (uid) void loadProfile(uid);
      else setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true);
      }
      const uid = session?.user.id ?? null;
      setUserId(uid);
      if (uid) void loadProfile(uid);
      else {
        setProfile(null);
        setClientDraft(null);
        setActiveOrder(null);
        setPasswordRecovery(false);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    if (
      typeof window !== 'undefined' &&
      window.location.hash.startsWith('#/admin')
    ) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page px-4 text-ink">
        <p className="text-sm font-semibold text-muted">Memuat akun...</p>
      </div>
    );
  }

  if (passwordRecovery) {
    return (
      <AuthScreen
        initialMode="reset"
        onRecoveryComplete={() => {
          setPasswordRecovery(false);
          if (typeof window !== 'undefined' && window.location.hash) {
            window.history.replaceState(null, '', window.location.pathname);
          }
          if (userId) void loadProfile(userId);
        }}
      />
    );
  }

  if (!userId) return <AuthScreen />;

  if (errorMsg || !profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-page px-4 text-center text-ink">
        <p className="text-sm font-semibold text-danger">
          {errorMsg ?? 'Profil tidak ditemukan.'}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void loadProfile(userId)}
            className="btn-secondary"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Coba lagi</span>
          </button>
          <button type="button" onClick={handleLogout} className="btn-primary">
            <LogOut className="h-4 w-4" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    );
  }

  if (profile.role === 'admin') {
    return (
      <AdminShell
        adminName={profile.nama || 'Admin'}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-screen bg-page text-ink">
      <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-ink">
              <Wrench className="h-4 w-4" strokeWidth={2.4} />
            </div>
            <span className="text-base font-extrabold tracking-tight">
              Fixit<span className="text-brand">28</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-bold capitalize text-brand">
              {profile.role}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-white text-muted hover:text-danger"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 py-5">
        {profile.role === 'klien' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-white p-1">
              <button
                type="button"
                onClick={() => setKlienTab('pesan')}
                className={`min-h-11 rounded-lg px-2 text-xs font-bold whitespace-nowrap transition ${
                  klienTab === 'pesan' ? 'bg-brand text-white' : 'text-muted'
                }`}
              >
                {activeOrder ? 'Pesanan Aktif' : 'Pesan Layanan'}
              </button>
              <button
                type="button"
                onClick={() => setKlienTab('riwayat')}
                className={`min-h-11 rounded-lg px-2 text-xs font-bold whitespace-nowrap transition ${
                  klienTab === 'riwayat' ? 'bg-brand text-white' : 'text-muted'
                }`}
              >
                Riwayat Transaksi
              </button>
            </div>

            {klienTab === 'riwayat' ? (
              <TransactionHistoryPanel userId={profile.id} role="klien" />
            ) : clientDraft || activeOrder ? (
              <ClientTukangSelect
                userId={profile.id}
                draft={
                  clientDraft ?? {
                    layanan: activeOrder!.layanan,
                    catatan: '',
                    fotoFile: null,
                    lat: activeOrder!.lat_kira,
                    lng: activeOrder!.lng_kira,
                    alamat: '',
                    darurat: activeOrder!.darurat,
                    jadwal: activeOrder!.jadwal,
                  }
                }
                activeOrder={activeOrder}
                onOrderCreated={(ord) => setActiveOrder(ord)}
                onOrderUpdated={(ord) => setActiveOrder(ord)}
                onBackToForm={() => {
                  setActiveOrder(null);
                  setClientDraft(null);
                }}
              />
            ) : (
              <ClientOrderForm
                initialDraft={clientDraft}
                onSubmitDraft={(draft) => setClientDraft(draft)}
              />
            )}
          </div>
        )}

        {profile.role === 'tukang' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-line bg-white p-1">
              <button
                type="button"
                onClick={() => setTukangTab('pesanan')}
                className={`min-h-11 rounded-lg px-2 text-xs font-bold whitespace-nowrap transition ${
                  tukangTab === 'pesanan' ? 'bg-brand text-white' : 'text-muted'
                }`}
              >
                Pesanan
              </button>
              <button
                type="button"
                onClick={() => setTukangTab('riwayat')}
                className={`min-h-11 rounded-lg px-2 text-xs font-bold whitespace-nowrap transition ${
                  tukangTab === 'riwayat' ? 'bg-brand text-white' : 'text-muted'
                }`}
              >
                Riwayat
              </button>
              <button
                type="button"
                onClick={() => setTukangTab('profil')}
                className={`min-h-11 rounded-lg px-2 text-xs font-bold whitespace-nowrap transition ${
                  tukangTab === 'profil' ? 'bg-brand text-white' : 'text-muted'
                }`}
              >
                Profil
              </button>
            </div>
            {tukangTab === 'pesanan' ? (
              <TukangOrderPanel userId={profile.id} />
            ) : tukangTab === 'riwayat' ? (
              <TransactionHistoryPanel userId={profile.id} role="tukang" />
            ) : (
              <TukangProfilePanel userId={profile.id} nama={profile.nama} />
            )}
          </div>
        )}

      </main>
    </div>
  );
}

export default App;
