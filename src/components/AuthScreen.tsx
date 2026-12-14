import {
  ArrowLeft,
  CheckCircle2,
  HardHat,
  Home,
  KeyRound,
  Loader2,
  Mail,
  Wrench,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type AuthMode = 'masuk' | 'daftar' | 'lupa' | 'reset';
type DaftarRole = 'klien' | 'tukang';

export interface AuthScreenProps {
  initialMode?: AuthMode;
  onRecoveryComplete?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  initialMode = 'masuk',
  onRecoveryComplete,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<DaftarRole>('klien');
  const [nama, setNama] = useState('');
  const [noHp, setNoHp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setMode('reset');
        setErrorMsg(null);
        setInfoMsg(null);
        setResetDone(false);
      }
    });
    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setResetDone(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      if (mode === 'masuk') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      } else if (mode === 'daftar') {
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
      } else if (mode === 'lupa') {
        const cleanEmail = email.trim();
        if (!cleanEmail) {
          throw new Error('Masukkan alamat email akun Anda.');
        }
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setInfoMsg(
          'Tautan atur ulang kata sandi telah dikirim ke email Anda. Periksa kotak masuk atau folder spam.'
        );
      } else if (mode === 'reset') {
        if (password.length < 6) {
          throw new Error('Kata sandi baru minimal 6 karakter.');
        }
        if (password !== confirmPassword) {
          throw new Error('Konfirmasi kata sandi tidak cocok.');
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setResetDone(true);
        setPassword('');
        setConfirmPassword('');
        setInfoMsg('Kata sandi baru berhasil disimpan.');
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
          {(mode === 'masuk' || mode === 'daftar') && (
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-page p-1">
              <button
                type="button"
                onClick={() => switchMode('masuk')}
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
                onClick={() => switchMode('daftar')}
                className={`min-h-10 rounded-lg text-sm font-bold transition ${
                  mode === 'daftar'
                    ? 'bg-white text-brand shadow-xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Daftar Baru
              </button>
            </div>
          )}

          {mode === 'lupa' && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => switchMode('masuk')}
                className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Kembali ke masuk</span>
              </button>
              <h2 className="pt-1 text-base font-extrabold text-ink">
                Lupa kata sandi
              </h2>
              <p className="text-xs text-muted">
                Masukkan email terdaftar untuk menerima tautan pembuatan kata
                sandi baru.
              </p>
            </div>
          )}

          {mode === 'reset' && (
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-brand">
                <KeyRound className="h-4 w-4" />
                <h2 className="text-base font-extrabold text-ink">
                  Buat kata sandi baru
                </h2>
              </div>
              <p className="text-xs text-muted">
                Masukkan kata sandi baru minimal 6 karakter untuk akun Anda.
              </p>
            </div>
          )}

          {mode === 'reset' && resetDone ? (
            <div className="mt-4 space-y-3">
              <div className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-ok">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{infoMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onRecoveryComplete) onRecoveryComplete();
                  else switchMode('masuk');
                }}
                className="btn-primary w-full"
              >
                Lanjutkan ke aplikasi
              </button>
            </div>
          ) : (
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

              {(mode === 'masuk' || mode === 'daftar' || mode === 'lupa') && (
                <div>
                  <label className="block text-xs font-bold text-ink">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input mt-1"
                  />
                </div>
              )}

              {(mode === 'masuk' || mode === 'daftar') && (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold text-ink">
                      Kata sandi
                    </label>
                    {mode === 'masuk' && (
                      <button
                        type="button"
                        onClick={() => switchMode('lupa')}
                        className="text-xs font-bold text-brand hover:underline"
                      >
                        Lupa kata sandi?
                      </button>
                    )}
                  </div>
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
              )}

              {mode === 'reset' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-ink">
                      Kata sandi baru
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

                  <div>
                    <label className="block text-xs font-bold text-ink">
                      Ulangi kata sandi baru
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="Ketik ulang kata sandi baru"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="input mt-1"
                    />
                  </div>
                </>
              )}

              {infoMsg && (
                <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-ok">
                  {infoMsg}
                </p>
              )}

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
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : mode === 'lupa' ? (
                  <Mail className="h-4 w-4" />
                ) : null}
                <span>
                  {mode === 'masuk'
                    ? 'Masuk sekarang'
                    : mode === 'daftar'
                    ? 'Buat akun'
                    : mode === 'lupa'
                    ? 'Kirim tautan atur ulang'
                    : 'Simpan kata sandi baru'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
