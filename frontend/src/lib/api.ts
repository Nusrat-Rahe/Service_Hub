const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";

type ApiObject = Record<string, unknown>;

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    result = null;
  }
  if (!response.ok) {
    const message =
      typeof result === "object" &&
      result !== null &&
      "message" in result &&
      typeof result.message === "string"
        ? result.message
        : "The request could not be completed.";
    throw new Error(message);
  }
  return result as T;
}

export type AdminRecord = {
  id: string;
  resourceId?: string;
  name: string;
  email?: string;
  service?: string;
  category?: string;
  description?: string;
  image?: string;
  date?: string;
  price?: number;
  status?: string;
  detail?: string;
  rating?: number;
  paymentStatus?: string;
  paymentMethod?: PaymentMethod;
  assignmentStatus?: "Unassigned" | "Assigned";
  assignedStaffName?: string;
  assignedStaffNames?: string[];
};

function isObject(value: unknown): value is ApiObject {
  return typeof value === "object" && value !== null;
}

function displayDate(value: unknown): string {
  if (typeof value !== "string" && !(value instanceof Date)) return "—";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);
}

function displayDateTime(value: unknown): string {
  if (typeof value !== "string" && !(value instanceof Date)) return "—";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

function recordId(record: ApiObject): string {
  const id = record._id ?? record.id;
  return typeof id === "string" ? id : "";
}

function stringValue(record: ApiObject, key: string, fallback = ""): string {
  const value = record[key];
  return typeof value === "string" ? value : fallback;
}

function isPaymentMethod(value: string): value is PaymentMethod {
  return ["bkash", "card", "cod", "bkash_demo", "card_demo"].includes(value);
}

function displayPaymentMethod(value: string): PaymentMethod | undefined {
  if (value === "bkash_demo") return "bkash";
  if (value === "card_demo") return "card";
  return isPaymentMethod(value) ? value : undefined;
}

function numberValue(record: ApiObject, key: string): number {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function mapRecord(section: string, record: ApiObject): AdminRecord {
  const status = stringValue(record, "status", "Active");
  if (section === "customers" || section === "admins") {
    return {
      id: recordId(record),
      resourceId: recordId(record),
      name: stringValue(record, "fullName", "Unknown"),
      email: stringValue(record, "email"),
      detail: section === "admins" ? "Administrator" : displayDate(record.createdAt),
      status,
    };
  }
  if (section === "bookings") {
    const categoryName = stringValue(record, "categoryName");
    const phone = stringValue(record, "phone");
    const address = stringValue(record, "address");
    const paymentStatus = stringValue(record, "paymentStatus", "Pending");
    const paymentMethod = stringValue(record, "paymentMethod");
    const assignmentStatus = stringValue(record, "assignmentStatus", "Unassigned");
    const assignedStaffName = stringValue(record, "assignedStaffName");
    const assignedStaffNames = Array.isArray(record.assignedStaffMembers)
      ? record.assignedStaffMembers
        .filter(isObject)
        .map((member) => stringValue(member, "staffName"))
        .filter(Boolean)
      : [];
    const cancellationDetails = status === "Cancelled"
      ? `Cancellation reason: ${stringValue(record, "cancellationReason", "Not recorded")} · Cancelled: ${displayDateTime(record.cancelledAt)}`
      : "";
    return {
      id: stringValue(record, "bookingId", recordId(record)),
      resourceId: recordId(record),
      name: stringValue(record, "customerName", "Customer"),
      service: stringValue(record, "serviceName"),
      category: categoryName,
      paymentStatus,
      paymentMethod: displayPaymentMethod(paymentMethod),
      date: displayDateTime(record.date),
      price: numberValue(record, "price"),
      status,
      detail: `Phone: ${phone || "—"} · ${address || "—"} · ${paymentMethod ? displayPaymentMethod(paymentMethod) ?? "Not selected" : "Not selected"} · ${paymentStatus}${cancellationDetails ? ` · ${cancellationDetails}` : ""}`,
      assignmentStatus: assignmentStatus === "Assigned" ? "Assigned" : "Unassigned",
      assignedStaffName,
      assignedStaffNames: assignedStaffNames.length > 0
        ? assignedStaffNames
        : assignedStaffName ? [assignedStaffName] : [],
    };
  }
  if (section === "payments") {
    return {
      id: stringValue(record, "transactionId", recordId(record)),
      resourceId: recordId(record),
      name: stringValue(record, "customerName", "Customer"),
      service: stringValue(record, "serviceName"),
      date: displayDate(record.date),
      price: numberValue(record, "amount"),
      status,
    };
  }
  if (section === "reviews") {
    return {
      id: recordId(record),
      resourceId: recordId(record),
      name: stringValue(record, "customerName", "Customer"),
      service: stringValue(record, "serviceName"),
      date: displayDate(record.createdAt),
      rating: numberValue(record, "rating"),
      detail: stringValue(record, "comment"),
      status,
    };
  }
  return {
    id: recordId(record),
    resourceId: recordId(record),
    name: stringValue(record, "title", "Notification"),
    service: stringValue(record, "message"),
    date: displayDate(record.createdAt),
    status,
    detail: stringValue(record, "message"),
  };
}

const sectionEndpoints: Record<string, { endpoint: string; key: string }> = {
  customers: { endpoint: "/api/admin/customers", key: "customers" },
  bookings: { endpoint: "/api/admin/bookings", key: "bookings" },
  payments: { endpoint: "/api/admin/payments", key: "payments" },
  reviews: { endpoint: "/api/admin/reviews", key: "reviews" },
  notifications: { endpoint: "/api/admin/notifications", key: "notifications" },
  admins: { endpoint: "/api/admin/admins", key: "admins" },
};

export async function getAdminRecords(section: string): Promise<AdminRecord[]> {
  const config = sectionEndpoints[section];
  if (!config) throw new Error("This admin section is not supported.");
  const response = await apiRequest<ApiObject>(config.endpoint);
  const records = response[config.key];
  if (!Array.isArray(records)) throw new Error(`The server returned invalid ${section} data.`);
  return records.filter(isObject).map((record) => mapRecord(section, record));
}

export type AdminOverview = {
  customers: number;
  services: number;
  bookings: number;
  pendingBookings: number;
  completedBookings: number;
  revenue: number;
  averageRating: number;
  bookingStatuses: Record<string, number>;
  popularServices: Array<{ name: string; count: number }>;
  recentBookings: Array<ApiObject>;
};

export function getAdminOverview() {
  return apiRequest<AdminOverview>("/api/admin/overview");
}

export type AdminReport = {
  period: "month" | "year";
  bookings: Array<{ _id: string; bookings: number }>;
  revenue: Array<{ _id: string; revenue: number }>;
  topServices: Array<{ _id: string; bookings: number }>;
};

export function getAdminReport(period: "month" | "year") {
  return apiRequest<AdminReport>(`/api/admin/reports?period=${period}`);
}

export function recordFromApi(section: string, value: unknown): AdminRecord {
  if (!isObject(value)) throw new Error("The server returned invalid record data.");
  return mapRecord(section, value);
}

export function formatApiDate(value: unknown) {
  return displayDate(value);
}

export function getApiString(record: ApiObject, key: string, fallback = "") {
  return stringValue(record, key, fallback);
}

export function getApiNumber(record: ApiObject, key: string) {
  return numberValue(record, key);
}

export function getApiId(record: ApiObject) {
  return recordId(record);
}

export function getService(serviceId: string) {
  return apiRequest<{ service: ServiceRecord }>(
    `/api/services/${encodeURIComponent(serviceId)}`,
  );
}

export function getServices() {
  return apiRequest<{ services: ServiceRecord[] }>("/api/services");
}

export type SubcategoryRecord = {
  _id: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  price?: number | null;
  includes: string[];
  duration: string;
  status?: "Active" | "Inactive";
};

export type CategoryRecord = {
  _id: string;
  name: string;
  slug: string;
  heading: string;
  service: ServiceRecord;
  subcategories: SubcategoryRecord[];
};

export function getCategories() {
  return apiRequest<{ categories: CategoryRecord[] }>("/api/categories");
}

export function getCategory(identifier: string) {
  return apiRequest<{ category: CategoryRecord }>(`/api/categories/${encodeURIComponent(identifier)}`);
}

export type ServiceSlot = {
  _id: string;
  serviceId: string;
  date: string;
  startTime: string;
  endTime: string;
  available: boolean;
};

export function getServiceSlots(serviceId: string, month: string) {
  const search = new URLSearchParams({ serviceId, month });
  return apiRequest<{ slots: ServiceSlot[] }>(`/api/slots?${search.toString()}`);
}

export function getPopularServices() {
  return apiRequest<{ services: PopularServiceRecord[] }>("/api/services/popular");
}

export type PopularServiceRecord = Pick<ServiceRecord, "_id" | "name" | "description" | "image">;

export type ServiceRecord = {
  _id: string;
  name: string;
  category: string;
  description: string;
  image?: string;
  price: number;
  status: "Active" | "Inactive";
};

export type AdminServiceRecord = ServiceRecord & {
  categoryId: string | null;
  categoryStatus: "Active" | "Inactive";
};

export type AdminSubcategoryRecord = SubcategoryRecord & {
  price: number | null;
  status: "Active" | "Inactive";
};

export function getServiceImageUrl(image: string | undefined) {
  if (!image || !image.startsWith("/uploads/services/")) return image ?? "";
  return `${apiUrl.replace(/\/$/, "")}${image}`;
}

export function getAdminServices() {
  return apiRequest<{ services: AdminServiceRecord[] }>("/api/admin/services");
}

export function getAdminService(id: string) {
  return apiRequest<{ service: AdminServiceRecord }>(`/api/admin/services/${encodeURIComponent(id)}`);
}

export function getAdminSubcategories(serviceId: string) {
  return apiRequest<{ categoryId: string; subcategories: AdminSubcategoryRecord[] }>(
    `/api/admin/services/${encodeURIComponent(serviceId)}/sub-categories`,
  );
}

export function createAdminService(formData: FormData) {
  return apiRequest<{ service: AdminServiceRecord }>("/api/admin/services", {
    method: "POST",
    body: formData,
  });
}

export function updateAdminService(id: string, formData: FormData) {
  return apiRequest<{ service: AdminServiceRecord }>(`/api/admin/services/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: formData,
  });
}

export function deleteAdminService(id: string) {
  return apiRequest<{ message: string }>(`/api/admin/services/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function createAdminSubcategory(
  serviceId: string,
  payload: { name: string; description: string; price: number },
) {
  return apiRequest<{ subcategory: AdminSubcategoryRecord }>(
    `/api/admin/services/${encodeURIComponent(serviceId)}/sub-categories`,
    { method: "POST", body: JSON.stringify(payload) },
  );
}

export function updateAdminSubcategory(
  serviceId: string,
  subcategoryId: string,
  payload: Partial<{ name: string; description: string; price: number; status: "Active" | "Inactive" }>,
) {
  return apiRequest<{ subcategory: AdminSubcategoryRecord }>(
    `/api/admin/services/${encodeURIComponent(serviceId)}/sub-categories/${encodeURIComponent(subcategoryId)}`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
}

export function deactivateAdminSubcategory(serviceId: string, subcategoryId: string) {
  return apiRequest<{ message: string }>(
    `/api/admin/services/${encodeURIComponent(serviceId)}/sub-categories/${encodeURIComponent(subcategoryId)}`,
    { method: "DELETE" },
  );
}

export type BookingRecord = {
  _id: string;
  bookingId: string;
  serviceName: string;
  categoryName?: string;
  subcategoryName?: string;
  serviceTypeName?: string;
  categoryId?: string;
  subcategoryId?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  phone?: string;
  address: string;
  notes: string;
  price: number;
  status: "Pending" | "Confirmed" | "In Progress" | "Completed" | "Cancelled";
  cancellationReason?: string | null;
  cancelledAt?: string | null;
  paymentMethod?: PaymentMethod;
  paymentStatus: "Pending" | "Paid" | "Failed" | "Refunded";
  assignmentStatus?: "Unassigned" | "Assigned";
};

export type AdminStaffCategory = {
  _id: string;
  name: string;
  status: "Active" | "Inactive";
};

export type AdminStaffRecord = {
  _id: string;
  staffId: string;
  fullName: string;
  phone: string;
  address: string;
  categoryId: string | { _id: string; name: string };
  status: "Active" | "Inactive";
  createdAt: string;
};

export type AdminBookingDetails = BookingRecord & {
  customerName: string;
  customerEmail: string;
  categoryId?: string | null;
  categoryName?: string;
  address: string;
  assignmentStatus: "Unassigned" | "Assigned";
  assignedStaffIds?: string[];
  assignedStaffMembers?: AdminBookingStaffMember[];
  assignedStaffId?: string | null;
  assignedStaffCode?: string;
  assignedStaffName?: string;
  assignmentHistory: Array<{
    action: "Assigned" | "Reassigned" | "Removed";
    staffCode: string;
    staffName: string;
    changedAt: string;
  }>;
};

export type AdminBookingStaffMember = {
  staffId: string;
  staffCode: string;
  staffName: string;
};

export type AvailableAdminStaff = {
  _id: string;
  staffId: string;
  fullName: string;
  phone: string;
};

export async function getAdminStaff() {
  return apiRequest<{ staff: AdminStaffRecord[] }>("/api/admin/staff");
}

export async function getAdminStaffCategories() {
  return apiRequest<{ categories: AdminStaffCategory[] }>("/api/admin/staff/categories");
}

export function createAdminStaff(payload: {
  fullName: string;
  phone: string;
  address: string;
  categoryId: string;
  status: "Active" | "Inactive";
}) {
  return apiRequest<{ staff: AdminStaffRecord }>("/api/admin/staff", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAdminStaff(id: string, payload: Partial<{
  fullName: string;
  phone: string;
  address: string;
  categoryId: string;
  status: "Active" | "Inactive";
}>) {
  return apiRequest<{ staff: AdminStaffRecord }>(`/api/admin/staff/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteAdminStaff(id: string) {
  return apiRequest<{ message: string }>(`/api/admin/staff/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function getAdminBooking(id: string) {
  return apiRequest<{ booking: AdminBookingDetails }>(`/api/admin/bookings/${encodeURIComponent(id)}`);
}

export function getAvailableAdminStaff(bookingId: string) {
  return apiRequest<{ availableStaff: AvailableAdminStaff[]; message?: string }>(
    `/api/admin/bookings/${encodeURIComponent(bookingId)}/available-staff`,
  );
}

export function assignAdminBookingStaff(bookingId: string, staffIds: string[]) {
  return apiRequest<{ booking: AdminBookingDetails }>(
    `/api/admin/bookings/${encodeURIComponent(bookingId)}/assignment`,
    { method: "PATCH", body: JSON.stringify({ staffIds }) },
  );
}

export function removeAdminBookingStaff(bookingId: string) {
  return apiRequest<{ booking: AdminBookingDetails }>(
    `/api/admin/bookings/${encodeURIComponent(bookingId)}/assignment`,
    { method: "DELETE" },
  );
}

export type ReviewRecord = {
  _id: string;
  customerId: string;
  bookingId: string;
  bookingReference?: string;
  serviceId?: string;
  serviceImage?: string;
  customerName: string;
  serviceName: string;
  rating: number;
  comment: string;
  status: "Pending" | "Published" | "Rejected" | "Hidden";
  createdAt: string;
};

export type PublicReviewRecord = Pick<
  ReviewRecord,
  "_id" | "customerName" | "serviceName" | "serviceId" | "serviceImage" | "rating" | "comment" | "createdAt"
> & { serviceId: string };

export type ReviewPage = {
  reviews: PublicReviewRecord[];
  total: number;
  offset: number;
  hasMore: boolean;
};

export function getMyReviews() {
  return apiRequest<{ reviews: ReviewRecord[] }>("/api/user/reviews");
}

export function getReviewTestimonials(offset = 0, limit = 6) {
  return apiRequest<ReviewPage>(`/api/reviews/testimonials?offset=${offset}&limit=${limit}`);
}

export function getAdminReviews() {
  return apiRequest<{ reviews: ReviewRecord[] }>("/api/admin/reviews");
}

export type PaymentMethod = "bkash" | "card" | "cod" | "bkash_demo" | "card_demo";
export type BookingPaymentMethod = Exclude<PaymentMethod, "bkash_demo" | "card_demo">;
export type PaymentStatus = "Paid" | "Pending" | "Failed" | "Refunded";

export type PaymentRecord = {
  _id: string;
  transactionId: string;
  bookingId: string;
  bookingCode?: string;
  customerId: string;
  customerName: string;
  customerEmail?: string;
  serviceName: string;
  paymentMethod?: PaymentMethod;
  date: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  bookingStatus?: BookingRecord["status"] | "Unknown";
  createdAt: string;
  updatedAt: string;
};

export type PaymentBookingDetails = {
  bookingId: string;
  date: string;
  startTime?: string;
  endTime?: string;
  categoryName?: string;
  subcategoryName?: string;
  phone?: string;
  address: string;
  notes: string;
  status: BookingRecord["status"];
  paymentStatus?: BookingRecord["paymentStatus"];
  paymentMethod?: PaymentMethod;
};

export function getMyPayments(filters: { status?: string; method?: string } = {}) {
  const search = new URLSearchParams();
  if (filters.status) search.set("status", filters.status);
  if (filters.method) search.set("method", filters.method);
  const query = search.size ? `?${search.toString()}` : "";
  return apiRequest<{ payments: PaymentRecord[] }>(`/api/user/payments${query}`);
}

export function getMyPayment(id: string) {
  return apiRequest<{ payment: PaymentRecord; booking: PaymentBookingDetails | null }>(
    `/api/user/payments/${encodeURIComponent(id)}`,
  );
}

export function getMyBookingPayment(id: string) {
  return apiRequest<{ payment: PaymentRecord | null }>(
    `/api/user/bookings/${encodeURIComponent(id)}/payment`,
  );
}

export function createBookingPayment(id: string, paymentMethod: BookingPaymentMethod) {
  return apiRequest<{ payment: PaymentRecord }>(
    `/api/user/bookings/${encodeURIComponent(id)}/payment`,
    { method: "POST", body: JSON.stringify({ paymentMethod }) },
  );
}

export type AdminPaymentSummary = {
  total: number;
  paid: number;
  pending: number;
  failed: number;
};

export function getAdminPayments(filters: { q?: string; status?: string; method?: string } = {}) {
  const search = new URLSearchParams();
  if (filters.q) search.set("q", filters.q);
  if (filters.status) search.set("status", filters.status);
  if (filters.method) search.set("method", filters.method);
  const query = search.size ? `?${search.toString()}` : "";
  return apiRequest<{ payments: PaymentRecord[]; summary: AdminPaymentSummary }>(
    `/api/admin/payments${query}`,
  );
}

export function getAdminPayment(id: string) {
  return apiRequest<{
    payment: PaymentRecord;
    booking: PaymentBookingDetails | null;
    customer: { fullName: string; email: string } | null;
  }>(`/api/admin/payments/${encodeURIComponent(id)}`);
}

export function confirmCodPayment(id: string) {
  return apiRequest<{ payment: PaymentRecord }>(
    `/api/admin/payments/${encodeURIComponent(id)}/status`,
    { method: "PATCH", body: JSON.stringify({ status: "Paid" }) },
  );
}

export type AdminBookingNotification = {
  _id: string;
  bookingRef: string;
  bookingId: string;
  customerName: string;
  serviceName: string;
  appointmentDate: string;
  createdAt: string;
  isRead: boolean;
};

export function getAdminBookingNotifications() {
  return apiRequest<{ notifications: AdminBookingNotification[]; unreadCount: number }>(
    "/api/admin/booking-notifications",
  );
}

export function markAdminBookingNotificationRead(id: string) {
  return apiRequest<{ message: string }>(
    `/api/admin/booking-notifications/${encodeURIComponent(id)}/read`,
    { method: "PATCH" },
  );
}

export function markAllAdminBookingNotificationsRead() {
  return apiRequest<{ message: string }>("/api/admin/booking-notifications/read-all", {
    method: "PATCH",
  });
}

export function getMyBookings() {
  return apiRequest<{ bookings: BookingRecord[] }>("/api/user/bookings");
}

export function getMyBooking(id: string) {
  return apiRequest<{ booking: BookingRecord }>(
    `/api/user/bookings/${encodeURIComponent(id)}`,
  );
}

export function createBooking(input: {
  serviceId: string;
  categoryId: string;
  subcategoryId: string;
  slotId: string;
  date: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  paymentMethod: BookingPaymentMethod;
}) {
  return apiRequest<{ booking: BookingRecord; payment: PaymentRecord }>("/api/user/bookings", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function cancelMyBooking(id: string, reason: string) {
  return apiRequest<{ booking: BookingRecord }>(
    `/api/user/bookings/${encodeURIComponent(id)}/cancel`,
    { method: "PATCH", body: JSON.stringify({ reason }) },
  );
}

export function createReview(
  bookingId: string,
  input: { rating: number; comment: string },
) {
  return apiRequest<{ review: ReviewRecord }>(
    `/api/user/bookings/${encodeURIComponent(bookingId)}/reviews`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export type UserProfile = {
  id: string;
  fullName: string;
  phone: string;
  address: string;
  area: string;
};

export async function getMyProfile() {
  return apiRequest<{ user: UserProfile }>("/api/user/profile");
}

export function updateMyProfile(profile: {
  fullName: string;
  phone: string;
  address: string;
  area: string;
}) {
  return apiRequest<{
    user: UserProfile;
  }>("/api/user/profile", {
    method: "PATCH",
    body: JSON.stringify(profile),
  });
}

export type SupportConversationStatus = "New" | "In Progress" | "Resolved";
export type SupportMessageEntry = {
  id: string;
  senderRole: "user" | "admin";
  senderId: string | null;
  senderName: string;
  message: string;
  createdAt: string;
};
export type SupportConversation = {
  id: string;
  userId: string | null;
  fullName: string;
  email: string;
  subject: string;
  status: SupportConversationStatus;
  createdAt: string;
  updatedAt: string;
  messages: SupportMessageEntry[];
};
export type SupportConversationSummary = Omit<SupportConversation, "messages"> & {
  latestMessage: string;
  latestMessageRole: "user" | "admin";
  messageCount: number;
};

export function getMySupportConversations() {
  return apiRequest<{ conversations: SupportConversationSummary[] }>("/api/support/mine");
}

export function getMySupportConversation(id: string) {
  return apiRequest<{ conversation: SupportConversation }>(
    `/api/support/mine/${encodeURIComponent(id)}`,
  );
}

export function createSupportConversation(input: { subject: string; message: string }) {
  return apiRequest<{ message: string; conversation: SupportConversation }>("/api/support", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function replyToMySupportConversation(id: string, message: string) {
  return apiRequest<{ message: string; conversation: SupportConversation }>(
    `/api/support/mine/${encodeURIComponent(id)}/messages`,
    { method: "POST", body: JSON.stringify({ message }) },
  );
}

export function getAdminSupportConversations() {
  return apiRequest<{ conversations: SupportConversationSummary[] }>("/api/support/admin");
}

export function getAdminSupportConversation(id: string) {
  return apiRequest<{ conversation: SupportConversation }>(
    `/api/support/admin/${encodeURIComponent(id)}`,
  );
}

export function replyToAdminSupportConversation(id: string, message: string) {
  return apiRequest<{ message: string; conversation: SupportConversation }>(
    `/api/support/admin/${encodeURIComponent(id)}/messages`,
    { method: "POST", body: JSON.stringify({ message }) },
  );
}

export function updateAdminSupportConversationStatus(
  id: string,
  status: SupportConversationStatus,
) {
  return apiRequest<{ message: string; conversation: SupportConversation }>(
    `/api/support/admin/${encodeURIComponent(id)}/status`,
    { method: "PATCH", body: JSON.stringify({ status }) },
  );
}
