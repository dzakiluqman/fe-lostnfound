import type { ItemStatus, ItemType, UserRole } from '@/core/types';

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function getStatusLabel(status: ItemStatus): string {
  const labels: Record<ItemStatus, string> = {
    active: 'Aktif / Terbuka',
    stored_at_security: 'Disimpan di Pos',
    in_claim_process: 'Proses Uji Klaim',
    resolved: 'Selesai (BAST)',
    cancelled: 'Dibatalkan',
    archived_unclaimed: 'Arsip Retensi',
  };
  return labels[status] ?? status;
}

export function getTypeLabel(type: ItemType): string {
  return type === 'found' ? 'Temuan' : 'Kehilangan';
}

export function getRoleLabel(role: UserRole): string {
  const labels: Record<UserRole, string> = {
    admin_satpam: 'Petugas Satpam',
    superadmin: 'Superadmin',
    user: 'Civitas (User)',
  };
  return labels[role] ?? role;
}

export function isSecurityOfficer(role?: UserRole | null): boolean {
  return role === 'admin_satpam' || role === 'superadmin';
}
