export type UserRole = 'user' | 'admin_satpam' | 'superadmin';
export type UserType = 'mahasiswa' | 'tendik' | 'satpam' | 'dosen' | 'umum';
export type ItemType = 'lost' | 'found';
export type ItemStatus =
  | 'active'
  | 'stored_at_security'
  | 'in_claim_process'
  | 'resolved'
  | 'cancelled'
  | 'archived_unclaimed';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  userType: UserType;
  identityNumber: string;
  facultyOrUnit?: string | null;
  phoneNumber?: string | null;
  avatarUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponseData {
  token: string;
  user: UserProfile;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
  userType: UserType;
  identityNumber: string;
  facultyOrUnit?: string;
  phoneNumber?: string;
}

export interface SecurityPost {
  id: string;
  postName: string;
  locationDescription: string;
  phoneExtension?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ItemReporterSummary {
  id: string;
  fullName: string;
  userType?: UserType;
  identityNumber?: string;
  facultyOrUnit?: string | null;
  phoneNumber?: string | null;
}

export interface LostFoundItem {
  id: string;
  userId?: string;
  title: string;
  description?: string | null;
  category?: string | null;
  type: ItemType;
  status: ItemStatus;
  location: string;
  imageUrl?: string | null;
  contactInfo?: string | null;
  reporterId?: string;
  reporter?: ItemReporterSummary | null;
  reporterName?: string | null;
  reporterUserType?: UserType | null;
  reporterUnit?: string | null;
  securityPostId?: string | null;
  securityPost?: SecurityPost | null;
  securityPostName?: string | null;
  securityPostLocation?: string | null;
  securityPostPhone?: string | null;
  storageLockerNumber?: string | null;
  securityReceivedAt?: string | null;
  securityReceivedBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ItemListFilters {
  type?: ItemType | '';
  status?: ItemStatus | '';
  category?: string;
  location?: string;
  securityPostId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface CreateItemInput {
  title: string;
  description?: string;
  category?: string;
  type: ItemType;
  location: string;
  imageUrl?: string;
  contactInfo?: string;
}

export interface UpdateItemInput {
  title?: string;
  description?: string;
  category?: string;
  location?: string;
  imageUrl?: string;
  contactInfo?: string;
}

export interface IntakeInput {
  securityPostId: string;
  storageLockerNumber: string;
}

export interface RelocateInput {
  securityPostId?: string;
  storageLockerNumber: string;
}

export interface ClaimStatusInput {
  status: 'in_claim_process' | 'stored_at_security';
}

export interface ValidateClaimInput {
  itemId: string;
  securityPostId?: string;
  claimantName: string;
  claimantIdentityNumber: string;
  claimantUserType: UserType;
  claimantPhone: string;
  proofDescription: string;
  claimantIdPhotoUrl?: string;
  handoverPhotoUrl: string;
  officerNotes?: string;
}

export interface ClaimValidation {
  id: string;
  itemId: string;
  securityPostId: string;
  securityOfficerId: string;
  bastNumber?: string | null;
  claimantName: string;
  claimantIdentityNumber: string;
  claimantUserType: UserType;
  claimantPhone: string;
  proofDescription: string;
  claimantIdPhotoUrl?: string | null;
  handoverPhotoUrl: string;
  officerNotes?: string | null;
  validatedAt?: string;
  createdAt?: string;
  item?: Partial<LostFoundItem> | null;
  securityPost?: Partial<SecurityPost> | null;
  securityOfficer?: { id: string; fullName: string } | null;
}

export interface ClaimListFilters {
  securityPostId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AdminMetrics {
  totalItems: number;
  lostCount: number;
  foundCount: number;
  intakeToday: number;
  resolvedToday: number;
  totalClaimsValidated: number;
  recoveryRatePercent: number;
  byStatus: Record<string, number>;
  storedPerPost: Array<{
    securityPostId: string;
    postName: string;
    count: number;
  }>;
}

export interface AdminHotspot {
  location: string;
  count: number;
  type?: ItemType;
}

export interface PresignedUploadResponse {
  uploadUrl: string;
  publicUrl?: string | null;
  fileUrl?: string;
  key: string;
  expiresIn?: number;
  method?: string;
  headers?: Record<string, string>;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  message?: string;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorEnvelope {
  success: false;
  error: string;
  details?: unknown;
}

export interface CachedReadEntry<T> {
  data: T;
  saved_at: string;
}

export type WriteOperationType =
  | 'create_item'
  | 'security_intake'
  | 'security_relocate'
  | 'security_claim_status'
  | 'validate_claim';

export type QueueItemStatus = 'pending' | 'syncing' | 'failed';

export interface OfflineWriteItem {
  client_ref: string;
  operation: WriteOperationType;
  label: string;
  endpoint: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  status: QueueItemStatus;
  lastError: string | null;
  lastErrorStatus?: number | null;
  fieldErrors?: Record<string, string[]>;
}

export interface ChatCounterpart {
  id: string;
  fullName: string;
  userType?: UserType;
  avatarUrl?: string | null;
}

export interface ChatLastMessage {
  id: string;
  senderId: string;
  message: string;
  isSystemMessage: boolean;
  createdAt: string;
}

export interface ChatRoom {
  id: string;
  itemId: string;
  inquirerId: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  itemTitle?: string | null;
  itemType?: ItemType | null;
  itemStatus?: ItemStatus | null;
  itemImageUrl?: string | null;
  isLocked?: boolean;
  counterpart?: ChatCounterpart | null;
  lastMessage?: ChatLastMessage | null;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  message: string;
  isSystemMessage: boolean;
  isRead: boolean;
  createdAt: string;
  senderName?: string | null;
  senderRole?: UserRole | null;
}

export interface ChatRoomMessagesPayload {
  roomId: string;
  itemId: string;
  isLocked: boolean;
  messages: ChatMessage[];
}
