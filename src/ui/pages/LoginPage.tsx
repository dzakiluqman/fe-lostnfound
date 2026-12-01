import { useState, type FormEvent } from 'react';
import { Lock, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { ApiException, type FieldErrorMap } from '@/core/errors';
import type { UserType } from '@/core/types';
import { useAuth } from '@/state/AuthContext';
import { FieldErrorText, GlassButton } from '../components/GlassPrimitives';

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
    <div className="min-h-screen shell-dark-gradient flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center gap-3 px-1">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-neutral-950 shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-white">
              Lost & Found Kampus
            </h1>
            <p className="text-xs text-neutral-400">
              Sistem Operasional Pos Satpam & BAST Digital
            </p>
          </div>
        </div>

        <div className="rounded-[28px] bg-white text-neutral-950 p-7 sm:p-8 space-y-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)]">
          <div className="grid grid-cols-2 gap-1 rounded-full bg-neutral-100 p-1 border border-neutral-200">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-full py-2 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-neutral-950 text-white'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-full py-2 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-neutral-950 text-white'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              Daftar Civitas
            </button>
          </div>

          {sessionNotice ? (
            <div className="rounded-xl border border-neutral-950 border-l-4 op-striped-alert bg-neutral-50 px-3.5 py-2.5 text-xs font-medium text-neutral-950">
              {sessionNotice}
            </div>
          ) : null}

          {formError ? (
            <div className="rounded-xl border border-neutral-950 border-l-4 op-striped-alert bg-neutral-50 px-3.5 py-2.5 text-xs font-medium text-neutral-950">
              {formError}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nama lengkap sesuai identitas"
                    className="op-input w-full rounded-xl px-3.5 py-2.5 text-sm placeholder:text-neutral-400"
                  />
                  <FieldErrorText errors={fieldErrors.fullName} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                      Tipe Pengguna
                    </label>
                    <select
                      value={userType}
                      onChange={(e) => setUserType(e.target.value as UserType)}
                      className="op-input w-full rounded-xl px-3 py-2.5 text-sm"
                    >
                      <option value="mahasiswa">Mahasiswa</option>
                      <option value="tendik">Tendik</option>
                      <option value="dosen">Dosen</option>
                      <option value="satpam">Satpam</option>
                      <option value="umum">Umum</option>
                    </select>
                    <FieldErrorText errors={fieldErrors.userType} />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                      NIM / NIP / NIK
                    </label>
                    <input
                      type="text"
                      value={identityNumber}
                      onChange={(e) => setIdentityNumber(e.target.value)}
                      placeholder="12345678"
                      className="op-input w-full rounded-xl px-3 py-2.5 text-sm tabular-nums placeholder:text-neutral-400"
                    />
                    <FieldErrorText errors={fieldErrors.identityNumber} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                      Fakultas / Unit
                    </label>
                    <input
                      type="text"
                      value={facultyOrUnit}
                      onChange={(e) => setFacultyOrUnit(e.target.value)}
                      placeholder="Opsional"
                      className="op-input w-full rounded-xl px-3 py-2.5 text-sm placeholder:text-neutral-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                      No. Telepon
                    </label>
                    <input
                      type="text"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="0812..."
                      className="op-input w-full rounded-xl px-3 py-2.5 text-sm tabular-nums placeholder:text-neutral-400"
                    />
                  </div>
                </div>
              </>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Email Kampus / Akun
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-neutral-400" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="petugas@kampus.ac.id"
                  className="op-input w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm placeholder:text-neutral-400"
                />
              </div>
              <FieldErrorText errors={fieldErrors.email} />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-neutral-400" />
                <input
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="op-input w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm placeholder:text-neutral-400"
                />
              </div>
              <FieldErrorText errors={fieldErrors.password} />
            </div>

            <GlassButton type="submit" loading={submitting} className="w-full rounded-full py-3">
              {mode === 'login' ? (
                'Masuk ke Dashboard'
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  Daftar & Masuk
                </>
              )}
            </GlassButton>
          </form>

          <p className="border-t border-neutral-100 pt-4 text-[11px] leading-relaxed text-neutral-500">
            Registrasi publik menetapkan peran <span className="font-mono text-neutral-800">user</span>. Operasi Pos Satpam memerlukan peran <span className="font-mono text-neutral-950 font-medium">admin_satpam</span> atau <span className="font-mono text-neutral-950 font-medium">superadmin</span>.
          </p>
        </div>
      </div>
    </div>
  );
}
