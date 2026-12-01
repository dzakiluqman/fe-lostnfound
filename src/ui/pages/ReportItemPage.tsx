import { useState, type FormEvent } from 'react';
import { CheckCircle2, CloudOff, Send, Upload } from 'lucide-react';
import { ApiException, type FieldErrorMap } from '@/core/errors';
import type { ItemType } from '@/core/types';
import { itemsRepository } from '@/data/itemsRepository';
import { useNetworkSync } from '@/state/NetworkSyncContext';
import { useToast } from '@/state/ToastContext';
import { FieldErrorText, GlassButton, GlassCard } from '../components/GlassPrimitives';

export function ReportItemPage({
  onCreated,
}: {
  onCreated: () => void;
}) {
  const { pushToast } = useToast();
  const { refreshQueue } = useNetworkSync();

  const [type, setType] = useState<ItemType>('found');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrorMap>({});
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    setFormError(null);
    try {
      const url = await itemsRepository.uploadFile(file, 'item_image');
      setImageUrl(url);
      pushToast({ variant: 'success', title: 'Foto barang berhasil diunggah' });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Gagal mengunggah foto.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setFormError(null);
    setFieldErrors({});
    setQueuedNotice(null);

    const localErrors: FieldErrorMap = {};
    if (title.trim().length < 3) {
      localErrors.title = ['Judul barang minimal 3 karakter.'];
    }
    if (location.trim().length < 3) {
      localErrors.location = ['Lokasi kejadian/temuan minimal 3 karakter.'];
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      const outcome = await itemsRepository.createItem({
        type,
        title: title.trim(),
        category: category.trim() || undefined,
        location: location.trim(),
        description: description.trim() || undefined,
        contactInfo: contactInfo.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
      });

      if (outcome.queued) {
        refreshQueue();
        setQueuedNotice(
          `Koneksi terputus. Laporan masuk antrean offline dengan client_ref ${outcome.queueItem.client_ref}.`,
        );
        pushToast({
          variant: 'warning',
          title: 'Disimpan ke antrean offline',
          description: 'Akan otomatis disinkronkan saat koneksi kembali.',
        });
      } else {
        pushToast({
          variant: 'success',
          title: 'Laporan berhasil dipublikasikan',
          description: outcome.data.title,
        });
        setTitle('');
        setCategory('');
        setLocation('');
        setDescription('');
        setContactInfo('');
        setImageUrl('');
        onCreated();
      }
    } catch (error) {
      if (error instanceof ApiException) {
        setFormError(error.message);
        setFieldErrors(error.fieldErrors);
      } else {
        setFormError(error instanceof Error ? error.message : 'Gagal menyimpan laporan.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          Catat Laporan Barang Baru
        </h2>
        <p className="text-xs sm:text-sm text-slate-400">
          Catat laporan barang temuan atau kehilangan. Mendukung validasi per field, anti-double-submit, dan antrean offline ber-client_ref.
        </p>
      </div>

      <GlassCard className="p-6 space-y-5">
        {formError ? (
          <div className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-4 py-3 text-xs sm:text-sm text-rose-200">
            {formError}
          </div>
        ) : null}

        {queuedNotice ? (
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/12 px-4 py-3 text-xs sm:text-sm text-amber-100 flex items-start gap-2.5">
            <CloudOff className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
            <div>
              <p className="font-medium">Tersimpan di Antrean Offline</p>
              <p className="mt-0.5 font-mono text-[11px] text-amber-200/90">{queuedNotice}</p>
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Jenis Laporan
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('found')}
                className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium transition cursor-pointer ${
                  type === 'found'
                    ? 'border-teal-400/45 bg-teal-500/15 text-teal-200'
                    : 'border-white/12 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                Barang Temuan (Found)
              </button>
              <button
                type="button"
                onClick={() => setType('lost')}
                className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium transition cursor-pointer ${
                  type === 'lost'
                    ? 'border-orange-400/45 bg-orange-500/15 text-orange-200'
                    : 'border-white/12 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                Barang Hilang (Lost)
              </button>
            </div>
            <FieldErrorText errors={fieldErrors.type} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Nama / Judul Barang *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Dompet Kulit Cokelat"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
              />
              <FieldErrorText errors={fieldErrors.title} />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Kategori
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Elektronik, Dokumen, Kunci..."
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
              />
              <FieldErrorText errors={fieldErrors.category} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Lokasi Kejadian / Ditemukan *
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Contoh: Lobby Gedung Rektorat Lantai 1"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
            />
            <FieldErrorText errors={fieldErrors.location} />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Deskripsi & Ciri Khusus
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Warna, merek, kondisi, waktu ditemukan..."
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
            />
            <FieldErrorText errors={fieldErrors.description} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Kontak Pelapor / Ekstensi Pos
              </label>
              <input
                type="text"
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="WA / Ext 101"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
              />
              <FieldErrorText errors={fieldErrors.contactInfo} />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                URL Foto Barang (Opsional)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... atau unggah"
                  className="glass-input flex-1 min-w-0 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-500"
                />
                <label className="glass-pill rounded-xl px-3 py-2.5 text-xs font-medium text-slate-200 hover:border-sky-400/40 cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingImage ? 'Unggah...' : 'Foto'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void handleUploadImage(e.target.files?.[0])}
                  />
                </label>
              </div>
              <FieldErrorText errors={fieldErrors.imageUrl} />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <CheckCircle2 className="h-3.5 w-3.5 text-sky-300" />
              Idempotency key otomatis disertakan
            </div>
            <GlassButton type="submit" loading={submitting}>
              <Send className="h-4 w-4" />
              Kirim Laporan
            </GlassButton>
          </div>
        </form>
      </GlassCard>
    </div>
  );
}
