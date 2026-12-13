import { HardHat, Home, Loader2, Wrench } from 'lucide-react';
import React, { useState } from 'react';
import { supabase } from '../lib/supabase';

type DaftarRole = 'klien' | 'tukang';

export const AuthScreen: React.FC = () => {
  const [mode, setMode] = useState<'masuk' | 'daftar'>('masuk');
  const [role, setRole] = useState<DaftarRole>('klien');
  const [nama, setNama] = useState('');
  const [noHp, setNoHp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      if (mode === 'masuk') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      } else {
        if (nama.trim().length < 2) {
          throw new Error('Isi nama lengkap minimal 2 huruf.');
        }
        if (noHp.trim().length < 8) {
          throw new Error('Isi nomor WhatsApp yang aktif.');
        }
        const safeRole: DaftarRole = role === 'tukang' ? 'tukang' : 'klien';
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              role: safeRole,
              nama: nama.trim(),
              no_hp: noHp.trim(),
            },
          },
        });
        if (error) throw error;
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memproses akun. Coba lagi.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-page px-4 py-8 text-ink">
      <div className="mx-auto w-full max-w-sm space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-ink shadow-xs">
            <Wrench className="h-6 w-6" strokeWidth={2.4} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-ink">
              Fixit<span className="text-brand">28</span>
            </h1>
            <p className="text-xs text-muted">Jasa tukang terpercaya Salatiga</p>
          </div>
        </div>

        <div className="card p-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-page p-1">
            <button
              type="button"
              onClick={() => {
                setMode('masuk');
                setErrorMsg(null);
              }}
              className={`min-h-10 rounded-lg text-sm font-bold transition ${
                mode === 'masuk'
                  ? 'bg-white text-brand shadow-xs'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('daftar');
                setErrorMsg(null);
              }}
              className={`min-h-10 rounded-lg text-sm font-bold transition ${
                mode === 'daftar'
                  ? 'bg-white text-brand shadow-xs'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Daftar Baru
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {mode === 'daftar' && (
              <>
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-ink">
                    Daftar sebagai
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole('klien')}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition ${
                        role === 'klien'
                          ? 'border-brand bg-brand-soft text-brand'
                          : 'border-line bg-white text-ink'
                      }`}
                    >
                      <Home className="h-5 w-5" />
                      <span className="text-xs font-bold">
                        Saya butuh tukang
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole('tukang')}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition ${
                        role === 'tukang'
                          ? 'border-brand bg-brand-soft text-brand'
                          : 'border-line bg-white text-ink'
                      }`}
                    >
                      <HardHat className="h-5 w-5" />
                      <span className="text-xs font-bold">Saya tukang</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink">
                    Nama lengkap
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Pak Slamet"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    className="input mt-1"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink">
                    Nomor HP / WhatsApp
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="Contoh: 081234567890"
                    value={noHp}
                    onChange={(e) => setNoHp(e.target.value)}
                    className="input mt-1"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-ink">Email</label>
              <input
                type="email"
                required
                placeholder="nama@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input mt-1"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink">
                Kata sandi
              </label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Minimal 6 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input mt-1"
              />
            </div>

            {errorMsg && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-danger">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{mode === 'masuk' ? 'Masuk sekarang' : 'Buat akun'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
