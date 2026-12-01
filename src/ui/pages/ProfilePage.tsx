import { useState, type FormEvent } from 'react';
import { Building2, PhoneCall, RefreshCw, Save, Shield } from 'lucide-react';
import { ApiException, type FieldErrorMap } from '@/core/errors';
import { authRepository } from '@/data/authRepository';
import { securityRepository } from '@/data/securityRepository';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';
import { useAsyncResource } from '@/state/useAsyncResource';
import { FieldErrorText, GlassButton, GlassCard, ResourceStateFrame } from '../components/GlassPrimitives';
import { getRoleLabel, isSecurityOfficer } from '../utils/format';

export function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const { pushToast } = useToast();
  const officer = isSecurityOfficer(user?.role);

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [facultyOrUnit, setFacultyOrUnit] = useState(user?.facultyOrUnit ?? '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? '');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrorMap>({});

  const postsResource = useAsyncResource(
    () => securityRepository.listPosts(false),
    (posts) => posts.length === 0,
    [officer],
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;

    setFormError(null);
    setFieldErrors({});

    if (!fullName.trim()) {
      setFieldErrors({ fullName: ['Nama lengkap wajib diisi.'] });
      return;
    }

    setSaving(true);
    try {
      await authRepository.updateMe({
        fullName: fullName.trim(),
        facultyOrUnit: facultyOrUnit.trim() || undefined,
        phoneNumber: phoneNumber.trim() || undefined,
      });
      await refreshProfile();
      pushToast({ variant: 'success', title: 'Profil berhasil diperbarui' });
    } catch (error) {
      if (error instanceof ApiException) {
        setFormError(error.message);
        setFieldErrors(error.fieldErrors);
      } else {
        setFormError(error instanceof Error ? error.message : 'Gagal memperbarui profil.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-neutral-200 pb-4">
        <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
          Profil Akun
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-neutral-600">
          Kelola informasi akun Anda{!officer ? ' dan lihat daftar Pos Satpam kampus.' : '.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <GlassCard className="lg:col-span-5 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-base font-semibold text-neutral-950">{user?.fullName}</p>
              <p className="text-xs text-neutral-500">{user?.email}</p>
            </div>
            <span className="rounded border border-neutral-950 bg-neutral-950 px-2.5 py-0.5 text-[11px] font-medium text-white">
              {user ? getRoleLabel(user.role) : '—'}
            </span>
          </div>

          <div className="border-t border-neutral-200 pt-4 space-y-2.5 text-xs">
            <div className="flex justify-between gap-3">
              <span className="text-neutral-500">Nomor Identitas</span>
              <span className="font-medium tabular-nums text-neutral-950">
                {user?.identityNumber ?? '—'}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-neutral-500">Jenis Pengguna</span>
              <span className="font-medium capitalize text-neutral-950">
                {user?.userType ?? '—'}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-neutral-500">Fakultas / Unit</span>
              <span className="font-medium text-neutral-950 text-right">
                {user?.facultyOrUnit || '—'}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-neutral-500">No. Telepon</span>
              <span className="font-medium tabular-nums text-neutral-950">
                {user?.phoneNumber || '—'}
              </span>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-7 p-6 space-y-4">
          <h3 className="text-sm font-semibold text-neutral-950">Perbarui Informasi Kontak</h3>

          {formError ? (
            <div className="rounded-md border border-neutral-950 border-l-4 op-striped-alert bg-neutral-50 px-3.5 py-2.5 text-xs font-medium text-neutral-950">
              {formError}
            </div>
          ) : null}

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Nama Lengkap *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="op-input w-full rounded-md px-3.5 py-2.5 text-sm"
              />
              <FieldErrorText errors={fieldErrors.fullName} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Fakultas / Unit Kerja
                </label>
                <input
                  type="text"
                  value={facultyOrUnit}
                  onChange={(e) => setFacultyOrUnit(e.target.value)}
                  placeholder="Opsional"
                  className="op-input w-full rounded-md px-3.5 py-2.5 text-sm placeholder:text-neutral-400"
                />
                <FieldErrorText errors={fieldErrors.facultyOrUnit} />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  No. Telepon / WhatsApp
                </label>
                <input
                  type="text"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="0812..."
                  className="op-input w-full rounded-md px-3.5 py-2.5 text-sm tabular-nums placeholder:text-neutral-400"
                />
                <FieldErrorText errors={fieldErrors.phoneNumber} />
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-neutral-100">
              <GlassButton type="submit" loading={saving}>
                <Save className="h-3.5 w-3.5" />
                Simpan Perubahan
              </GlassButton>
            </div>
          </form>
        </GlassCard>
      </div>

      {!officer ? (
        <section className="space-y-3 pt-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-neutral-950 flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Direktori Pos Satpam Kampus
              </h3>
              <p className="text-xs text-neutral-500">
                Lokasi penitipan fisik barang temuan dan pengambilan barang terverifikasi.
              </p>
            </div>
            <GlassButton
              size="sm"
              variant="secondary"
              loading={postsResource.isRefreshing}
              onClick={() => void postsResource.reload()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat Ulang
            </GlassButton>
          </div>

          <ResourceStateFrame
            status={postsResource.status}
            error={postsResource.error}
            errorStatus={postsResource.errorStatus}
            isFromCache={postsResource.isFromCache}
            savedAt={postsResource.savedAt}
            isRefreshing={postsResource.isRefreshing}
            onRefresh={() => void postsResource.reload()}
            emptyTitle="Tidak Ada Pos Satpam Aktif"
            emptyDescription="Belum ada daftar pos satpam yang tersedia."
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {(postsResource.data ?? []).map((post) => (
                <GlassCard key={post.id} interactive className="p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-neutral-950">{post.postName}</h4>
                    <span className="shrink-0 rounded border border-neutral-950 bg-neutral-950 px-2 py-0.5 text-[10px] font-medium text-white">
                      Aktif
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                    <span>{post.locationDescription}</span>
                  </p>
                  {post.phoneExtension ? (
                    <p className="text-xs font-mono tabular-nums text-neutral-950 flex items-center gap-1.5 pt-1">
                      <PhoneCall className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                      Ext. {post.phoneExtension}
                    </p>
                  ) : null}
                </GlassCard>
              ))}
            </div>
          </ResourceStateFrame>
        </section>
      ) : null}
    </div>
  );
}
