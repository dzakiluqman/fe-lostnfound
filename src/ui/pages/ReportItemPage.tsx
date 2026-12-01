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
        setQueuedNotice(outcome.queueItem.client_ref);
        pushToast({
          variant: 'warning',
          title: 'Disimpan ke antrean offline',
          description: 'Akan disinkronkan saat koneksi kembali.',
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
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="border-b border-neutral-200 pb-4">
        <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
          Catat Laporan Barang Baru
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-neutral-600">
          Catat laporan barang temuan atau kehilangan untuk segera ditindaklanjuti.
        </p>
      </div>

      <GlassCard className="overflow-hidden">
        <div className="border-b border-neutral-200 bg-neutral-50 px-6 py-3 flex items-center justify-between text-xs text-neutral-600">
          <span className="font-medium text-neutral-950">Formulir Pencatatan</span>
          <span>Data Barang</span>
        </div>

        <div className="p-6 space-y-5">
          {formError ? (
            <div className="rounded-md border border-neutral-950 border-l-4 op-striped-alert bg-neutral-50 px-4 py-3 text-xs sm:text-sm font-medium text-neutral-950">
              {formError}
            </div>
          ) : null}

          {queuedNotice ? (
            <div className="rounded-md border border-neutral-950 border-l-4 op-striped-alert bg-neutral-50 px-4 py-3 text-xs sm:text-sm text-neutral-950 flex items-start gap-2.5">
              <CloudOff className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Tersimpan di Antrean Offline</p>
                <p className="mt-0.5 text-xs text-neutral-700">
                  Laporan disimpan di perangkat (Ref <span className="font-mono">#{queuedNotice.slice(0, 8)}</span>) dan akan otomatis dikirim saat koneksi pulih.
                </p>
              </div>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Jenis Laporan
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setType('found')}
                  className={`rounded-md border px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    type === 'found'
                      ? 'border-neutral-950 bg-neutral-950 text-white'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  Barang Temuan (Found)
                </button>
                <button
                  type="button"
                  onClick={() => setType('lost')}
                  className={`rounded-md border px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    type === 'lost'
                      ? 'border-neutral-950 bg-neutral-950 text-white'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  Barang Hilang (Lost)
                </button>
              </div>
              <FieldErrorText errors={fieldErrors.type} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Nama / Judul Barang *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Dompet Kulit Cokelat"
                  className="op-input w-full rounded-md px-3.5 py-2.5 text-sm placeholder:text-neutral-400"
                />
                <FieldErrorText errors={fieldErrors.title} />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Kategori
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Elektronik, Dokumen, Kunci..."
                  className="op-input w-full rounded-md px-3.5 py-2.5 text-sm placeholder:text-neutral-400"
                />
                <FieldErrorText errors={fieldErrors.category} />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Lokasi Kejadian / Ditemukan *
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Contoh: Lobby Gedung Rektorat Lantai 1"
                className="op-input w-full rounded-md px-3.5 py-2.5 text-sm placeholder:text-neutral-400"
              />
              <FieldErrorText errors={fieldErrors.location} />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                Deskripsi & Ciri Khusus
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Warna, merek, kondisi, waktu ditemukan..."
                className="op-input w-full rounded-md px-3.5 py-2.5 text-sm placeholder:text-neutral-400"
              />
              <FieldErrorText errors={fieldErrors.description} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  Kontak Pelapor / Ekstensi Pos
                </label>
                <input
                  type="text"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="WA / Ext 101"
                  className="op-input w-full rounded-md px-3.5 py-2.5 text-sm tabular-nums placeholder:text-neutral-400"
                />
                <FieldErrorText errors={fieldErrors.contactInfo} />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                  URL Foto Barang (Opsional)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... atau unggah"
                    className="op-input flex-1 min-w-0 rounded-md px-3 py-2.5 text-sm placeholder:text-neutral-400"
                  />
                  <label className="rounded-md border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 px-3 py-2.5 text-xs font-medium text-neutral-950 cursor-pointer inline-flex items-center gap-1.5 shrink-0">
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

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-neutral-200">
              <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                <CheckCircle2 className="h-3.5 w-3.5 text-neutral-950" />
                <span>Pengiriman aman dengan antrean otomatis saat offline</span>
              </div>
              <GlassButton type="submit" loading={submitting}>
                <Send className="h-3.5 w-3.5" />
                Kirim Laporan
              </GlassButton>
            </div>
          </form>
        </div>
      </GlassCard>
    </div>
  );
}
