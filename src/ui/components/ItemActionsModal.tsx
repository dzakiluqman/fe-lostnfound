import { useState, type FormEvent } from 'react';
import { Upload, X } from 'lucide-react';
import { ApiException, type FieldErrorMap } from '@/core/errors';
import type { LostFoundItem, SecurityPost, UserType } from '@/core/types';
import { claimsRepository } from '@/data/claimsRepository';
import { itemsRepository } from '@/data/itemsRepository';
import { securityRepository } from '@/data/securityRepository';
import { useNetworkSync } from '@/state/NetworkSyncContext';
import { useToast } from '@/state/ToastContext';
import { FieldErrorText, GlassButton, GlassCard } from './GlassPrimitives';

export type ItemActionMode = 'intake' | 'relocate' | 'claim_status' | 'bast';

export function ItemActionsModal({
  item,
  mode,
  posts,
  onClose,
  onCompleted,
}: {
  item: LostFoundItem;
  mode: ItemActionMode;
  posts: SecurityPost[];
  onClose: () => void;
  onCompleted: () => void;
}) {
  const { pushToast } = useToast();
  const { refreshQueue } = useNetworkSync();

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrorMap>({});

  const [securityPostId, setSecurityPostId] = useState(
    item.securityPostId ?? posts[0]?.id ?? '',
  );
  const [lockerNumber, setLockerNumber] = useState(item.storageLockerNumber ?? '');
  const [claimStatus, setClaimStatus] = useState<'in_claim_process' | 'stored_at_security'>(
    item.status === 'in_claim_process' ? 'stored_at_security' : 'in_claim_process',
  );

  const [claimantName, setClaimantName] = useState('');
  const [claimantIdentityNumber, setClaimantIdentityNumber] = useState('');
  const [claimantUserType, setClaimantUserType] = useState<UserType>('mahasiswa');
  const [claimantPhone, setClaimantPhone] = useState('');
  const [proofDescription, setProofDescription] = useState('');
  const [claimantIdPhotoUrl, setClaimantIdPhotoUrl] = useState('');
  const [handoverPhotoUrl, setHandoverPhotoUrl] = useState('');
  const [officerNotes, setOfficerNotes] = useState('');
  const [uploadingField, setUploadingField] = useState<'claimant_id' | 'handover_photo' | null>(null);

  const handleUploadPhoto = async (
    file: File | undefined,
    purpose: 'claimant_id' | 'handover_photo',
  ) => {
    if (!file) return;
    setUploadingField(purpose);
    setFormError(null);
    try {
      const url = await itemsRepository.uploadFile(file, purpose);
      if (purpose === 'claimant_id') {
        setClaimantIdPhotoUrl(url);
      } else {
        setHandoverPhotoUrl(url);
      }
      pushToast({ variant: 'success', title: 'Foto berhasil diunggah' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
      setFormError(msg);
    } finally {
      setUploadingField(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setFormError(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      if (mode === 'intake') {
        const localErrors: FieldErrorMap = {};
        if (!securityPostId) localErrors.securityPostId = ['Pilih Pos Satpam terlebih dahulu.'];
        if (!lockerNumber.trim()) localErrors.storageLockerNumber = ['Nomor loker wajib diisi.'];
        if (Object.keys(localErrors).length > 0) {
          setFieldErrors(localErrors);
          return;
        }

        const outcome = await securityRepository.intakeItem(
          item.id,
          { securityPostId, storageLockerNumber: lockerNumber.trim() },
          item.title,
        );
        if (outcome.queued) {
          refreshQueue();
          pushToast({
            variant: 'warning',
            title: 'Intake masuk antrean offline',
            description: `client_ref: ${outcome.queueItem.client_ref.slice(0, 8)}...`,
          });
        } else {
          pushToast({ variant: 'success', title: 'Barang tercatat di Pos Satpam' });
        }
        onCompleted();
        onClose();
        return;
      }

      if (mode === 'relocate') {
        const localErrors: FieldErrorMap = {};
        if (!lockerNumber.trim()) localErrors.storageLockerNumber = ['Nomor loker baru wajib diisi.'];
        if (Object.keys(localErrors).length > 0) {
          setFieldErrors(localErrors);
          return;
        }

        const outcome = await securityRepository.relocateItem(
          item.id,
          {
            securityPostId: securityPostId || undefined,
            storageLockerNumber: lockerNumber.trim(),
          },
          item.title,
        );
        if (outcome.queued) {
          refreshQueue();
          pushToast({ variant: 'warning', title: 'Relokasi masuk antrean offline' });
        } else {
          pushToast({ variant: 'success', title: 'Lokasi loker diperbarui' });
        }
        onCompleted();
        onClose();
        return;
      }

      if (mode === 'claim_status') {
        const outcome = await securityRepository.updateClaimStatus(
          item.id,
          { status: claimStatus },
          item.title,
        );
        if (outcome.queued) {
          refreshQueue();
          pushToast({ variant: 'warning', title: 'Perubahan status klaim masuk antrean offline' });
        } else {
          pushToast({ variant: 'success', title: 'Status uji klaim diperbarui' });
        }
        onCompleted();
        onClose();
        return;
      }

      const bastErrors: FieldErrorMap = {};
      if (!claimantName.trim()) bastErrors.claimantName = ['Nama pengklaim wajib diisi.'];
      if (!claimantIdentityNumber.trim()) {
        bastErrors.claimantIdentityNumber = ['NIM / NIP / NIK wajib diisi.'];
      }
      if (!claimantPhone.trim()) bastErrors.claimantPhone = ['Nomor telepon wajib diisi.'];
      if (!proofDescription.trim()) bastErrors.proofDescription = ['Bukti kepemilikan wajib diisi.'];
      if (!handoverPhotoUrl.trim()) {
        bastErrors.handoverPhotoUrl = ['URL/foto serah terima wajib diisi.'];
      }
      if (Object.keys(bastErrors).length > 0) {
        setFieldErrors(bastErrors);
        return;
      }

      const outcome = await claimsRepository.validateClaim({
        itemId: item.id,
        securityPostId: securityPostId || undefined,
        claimantName: claimantName.trim(),
        claimantIdentityNumber: claimantIdentityNumber.trim(),
        claimantUserType,
        claimantPhone: claimantPhone.trim(),
        proofDescription: proofDescription.trim(),
        claimantIdPhotoUrl: claimantIdPhotoUrl.trim() || undefined,
        handoverPhotoUrl: handoverPhotoUrl.trim(),
        officerNotes: officerNotes.trim() || undefined,
      });

      if (outcome.queued) {
        refreshQueue();
        pushToast({ variant: 'warning', title: 'Validasi BAST masuk antrean offline' });
      } else {
        pushToast({
          variant: 'success',
          title: 'BAST Digital diterbitkan & barang resolved',
        });
      }
      onCompleted();
      onClose();
    } catch (error) {
      if (error instanceof ApiException) {
        setFormError(error.message);
        setFieldErrors(error.fieldErrors);
      } else {
        setFormError(error instanceof Error ? error.message : 'Operasi gagal.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const titleMap: Record<ItemActionMode, string> = {
    intake: 'Konfirmasi Intake Fisik Pos Satpam',
    relocate: 'Relokasi Pos / Loker Penyimpanan',
    claim_status: 'Ubah Status Uji Klaim',
    bast: 'Validasi Klaim & Terbitkan BAST Digital',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 p-4 backdrop-blur-[2px] overflow-y-auto">
      <GlassCard className="w-full max-w-lg my-8 overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-neutral-200 bg-neutral-50 px-6 py-4">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold tracking-tight text-neutral-950">
              {titleMap[mode]}
            </h3>
            <p className="text-xs text-neutral-600 mt-0.5 truncate">{item.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-950 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {formError ? (
            <div className="rounded-md border border-neutral-950 border-l-4 op-striped-alert bg-neutral-50 px-3.5 py-2.5 text-xs font-medium text-neutral-950">
              {formError}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'intake' || mode === 'relocate' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Pos Satpam Penyimpanan
                  </label>
                  <select
                    value={securityPostId}
                    onChange={(e) => setSecurityPostId(e.target.value)}
                    className="op-input w-full rounded-md px-3 py-2.5 text-sm"
                  >
                    <option value="">Pilih Pos Satpam</option>
                    {posts.map((post) => (
                      <option key={post.id} value={post.id}>
                        {post.postName}
                      </option>
                    ))}
                  </select>
                  <FieldErrorText errors={fieldErrors.securityPostId} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Nomor Loker / Rak
                  </label>
                  <input
                    type="text"
                    value={lockerNumber}
                    onChange={(e) => setLockerNumber(e.target.value)}
                    placeholder="Contoh: LKR-A04"
                    className="op-input w-full rounded-md px-3 py-2.5 text-sm placeholder:text-neutral-400"
                  />
                  <FieldErrorText errors={fieldErrors.storageLockerNumber} />
                </div>
              </>
            ) : null}

            {mode === 'claim_status' ? (
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Status Proses Klaim
                </label>
                <select
                  value={claimStatus}
                  onChange={(e) =>
                    setClaimStatus(e.target.value as 'in_claim_process' | 'stored_at_security')
                  }
                  className="op-input w-full rounded-md px-3 py-2.5 text-sm"
                >
                  <option value="in_claim_process">Mulai Uji Klaim (in_claim_process)</option>
                  <option value="stored_at_security">
                    Kembalikan ke Penyimpanan (stored_at_security)
                  </option>
                </select>
                <FieldErrorText errors={fieldErrors.status} />
              </div>
            ) : null}

            {mode === 'bast' ? (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Nama Pengklaim *
                    </label>
                    <input
                      type="text"
                      value={claimantName}
                      onChange={(e) => setClaimantName(e.target.value)}
                      placeholder="Nama lengkap penerima"
                      className="op-input w-full rounded-md px-3 py-2 text-sm"
                    />
                    <FieldErrorText errors={fieldErrors.claimantName} />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      NIM / NIP / NIK *
                    </label>
                    <input
                      type="text"
                      value={claimantIdentityNumber}
                      onChange={(e) => setClaimantIdentityNumber(e.target.value)}
                      placeholder="Nomor identitas"
                      className="op-input w-full rounded-md px-3 py-2 text-sm tabular-nums"
                    />
                    <FieldErrorText errors={fieldErrors.claimantIdentityNumber} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      Status Civitas
                    </label>
                    <select
                      value={claimantUserType}
                      onChange={(e) => setClaimantUserType(e.target.value as UserType)}
                      className="op-input w-full rounded-md px-3 py-2 text-sm"
                    >
                      <option value="mahasiswa">Mahasiswa</option>
                      <option value="dosen">Dosen</option>
                      <option value="tendik">Tendik</option>
                      <option value="umum">Umum</option>
                    </select>
                    <FieldErrorText errors={fieldErrors.claimantUserType} />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
                      No. Telepon / WA *
                    </label>
                    <input
                      type="text"
                      value={claimantPhone}
                      onChange={(e) => setClaimantPhone(e.target.value)}
                      placeholder="0812..."
                      className="op-input w-full rounded-md px-3 py-2 text-sm tabular-nums"
                    />
                    <FieldErrorText errors={fieldErrors.claimantPhone} />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Pos Penyerahan
                  </label>
                  <select
                    value={securityPostId}
                    onChange={(e) => setSecurityPostId(e.target.value)}
                    className="op-input w-full rounded-md px-3 py-2 text-sm"
                  >
                    <option value="">Gunakan pos barang saat ini</option>
                    {posts.map((post) => (
                      <option key={post.id} value={post.id}>
                        {post.postName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Deskripsi Bukti Kepemilikan *
                  </label>
                  <textarea
                    rows={2}
                    value={proofDescription}
                    onChange={(e) => setProofDescription(e.target.value)}
                    placeholder="Ciri khusus / serial number / bukti cocok"
                    className="op-input w-full rounded-md px-3 py-2 text-sm"
                  />
                  <FieldErrorText errors={fieldErrors.proofDescription} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Foto Serah Terima (URL atau Unggah) *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={handoverPhotoUrl}
                      onChange={(e) => setHandoverPhotoUrl(e.target.value)}
                      placeholder="https://... atau unggah file"
                      className="op-input flex-1 rounded-md px-3 py-2 text-sm"
                    />
                    <label className="rounded-md border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 px-3 py-2 text-xs font-medium text-neutral-950 cursor-pointer inline-flex items-center gap-1.5">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingField === 'handover_photo' ? 'Unggah...' : 'Pilih'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => void handleUploadPhoto(e.target.files?.[0], 'handover_photo')}
                      />
                    </label>
                  </div>
                  <FieldErrorText errors={fieldErrors.handoverPhotoUrl} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Foto KTM / Identitas (Opsional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={claimantIdPhotoUrl}
                      onChange={(e) => setClaimantIdPhotoUrl(e.target.value)}
                      placeholder="Opsional: URL atau unggah foto KTM"
                      className="op-input flex-1 rounded-md px-3 py-2 text-sm"
                    />
                    <label className="rounded-md border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 px-3 py-2 text-xs font-medium text-neutral-950 cursor-pointer inline-flex items-center gap-1.5">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingField === 'claimant_id' ? 'Unggah...' : 'Pilih'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => void handleUploadPhoto(e.target.files?.[0], 'claimant_id')}
                      />
                    </label>
                  </div>
                  <FieldErrorText errors={fieldErrors.claimantIdPhotoUrl} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Catatan Petugas (Opsional)
                  </label>
                  <input
                    type="text"
                    value={officerNotes}
                    onChange={(e) => setOfficerNotes(e.target.value)}
                    placeholder="Catatan tambahan penyerahan"
                    className="op-input w-full rounded-md px-3 py-2 text-sm"
                  />
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
              <GlassButton type="button" variant="ghost" onClick={onClose}>
                Batal
              </GlassButton>
              <GlassButton type="submit" loading={submitting}>
                Simpan Perubahan
              </GlassButton>
            </div>
          </form>
        </div>
      </GlassCard>
    </div>
  );
}
