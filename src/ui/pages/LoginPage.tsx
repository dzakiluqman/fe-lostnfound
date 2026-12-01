import { useState, type FormEvent } from 'react';
import { Lock, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { ApiException, type FieldErrorMap } from '@/core/errors';
import type { UserType } from '@/core/types';
import { useAuth } from '@/state/AuthContext';
import { FieldErrorText, GlassButton, GlassCard } from '../components/GlassPrimitives';

export function LoginPage() {
  const { login, register, sessionNotice, clearSessionNotice } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [userType, setUserType] = useState<UserType>('mahasiswa');
  const [identityNumber, setIdentityNumber] = useState('');
  const [facultyOrUnit, setFacultyOrUnit] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrorMap>({});

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setFormError(null);
    setFieldErrors({});
    clearSessionNotice();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setFormError(null);
    setFieldErrors({});
    clearSessionNotice();

    const localErrors: FieldErrorMap = {};
    if (!email.trim()) localErrors.email = ['Email wajib diisi.'];
    if (!password || password.length < 6) {
      localErrors.password = ['Kata sandi minimal 6 karakter.'];
    }
    if (mode === 'register') {
      if (!fullName.trim()) localErrors.fullName = ['Nama lengkap wajib diisi.'];
      if (!identityNumber.trim()) localErrors.identityNumber = ['NIM / NIP / NIK wajib diisi.'];
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email: email.trim(), password });
      } else {
        await register({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          userType,
          identityNumber: identityNumber.trim(),
          facultyOrUnit: facultyOrUnit.trim() || undefined,
          phoneNumber: phoneNumber.trim() || undefined,
        });
      }
    } catch (error) {
      if (error instanceof ApiException) {
        setFormError(error.message);
        setFieldErrors(error.fieldErrors);
      } else {
        setFormError(error instanceof Error ? error.message : 'Autentikasi gagal.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/15 border border-sky-400/35 text-sky-300 shadow-[0_0_32px_-8px_rgba(56,189,248,0.65)]">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Lost & Found Kampus
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Dashboard Operasional Pos Satpam & Manajemen BAST Digital
          </p>
        </div>

        <GlassCard className="p-6 sm:p-7 space-y-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950/50 p-1 border border-white/10">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-lg py-2 text-xs font-medium transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-lg py-2 text-xs font-medium transition cursor-pointer ${
                mode === 'register'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              Daftar Civitas
            </button>
          </div>

          {sessionNotice ? (
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-100">
              {sessionNotice}
            </div>
          ) : null}

          {formError ? (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
              {formError}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nama lengkap sesuai identitas"
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                  />
                  <FieldErrorText errors={fieldErrors.fullName} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Tipe Pengguna
                    </label>
                    <select
                      value={userType}
                      onChange={(e) => setUserType(e.target.value as UserType)}
                      className="glass-input w-full rounded-xl px-3 py-2.5 text-sm text-white"
                    >
                      <option value="mahasiswa" className="bg-slate-900">Mahasiswa</option>
                      <option value="tendik" className="bg-slate-900">Tendik</option>
                      <option value="dosen" className="bg-slate-900">Dosen</option>
                      <option value="satpam" className="bg-slate-900">Satpam</option>
                      <option value="umum" className="bg-slate-900">Umum</option>
                    </select>
                    <FieldErrorText errors={fieldErrors.userType} />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      NIM / NIP / NIK
                    </label>
                    <input
                      type="text"
                      value={identityNumber}
                      onChange={(e) => setIdentityNumber(e.target.value)}
                      placeholder="12345678"
                      className="glass-input w-full rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-500"
                    />
                    <FieldErrorText errors={fieldErrors.identityNumber} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Fakultas / Unit
                    </label>
                    <input
                      type="text"
                      value={facultyOrUnit}
                      onChange={(e) => setFacultyOrUnit(e.target.value)}
                      placeholder="Opsional"
                      className="glass-input w-full rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      No. Telepon
                    </label>
                    <input
                      type="text"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="0812..."
                      className="glass-input w-full rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>
              </>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email Kampus / Akun
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="petugas@kampus.ac.id"
                  className="glass-input w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                />
              </div>
              <FieldErrorText errors={fieldErrors.email} />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="glass-input w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                />
              </div>
              <FieldErrorText errors={fieldErrors.password} />
            </div>

            <GlassButton type="submit" loading={submitting} className="w-full">
              {mode === 'login' ? 'Masuk ke Dashboard' : (
                <>
                  <UserPlus className="h-4 w-4" />
                  Daftar & Masuk
                </>
              )}
            </GlassButton>
          </form>

          <p className="text-[11px] leading-relaxed text-slate-400 text-center">
            Registrasi publik menghasilkan peran <span className="font-mono text-slate-300">user</span>. Fitur khusus Pos Satpam membutuhkan akun dengan peran <span className="font-mono text-sky-300">admin_satpam</span> atau <span className="font-mono text-sky-300">superadmin</span>.
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
