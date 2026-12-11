"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CirclePlus, Pencil, Search, Trash2, Users, X } from "lucide-react";
import {
  createAdminStaff,
  deleteAdminStaff,
  getAdminStaff,
  getAdminStaffCategories,
  updateAdminStaff,
  type AdminStaffCategory,
  type AdminStaffRecord,
} from "@/lib/api";

type StaffForm = {
  fullName: string;
  phone: string;
  address: string;
  categoryId: string;
  status: "Active" | "Inactive";
};

const emptyForm: StaffForm = {
  fullName: "",
  phone: "",
  address: "",
  categoryId: "",
  status: "Active",
};

function categoryIdFor(staff: AdminStaffRecord) {
  return typeof staff.categoryId === "string" ? staff.categoryId : staff.categoryId?._id ?? "";
}

function categoryNameFor(staff: AdminStaffRecord) {
  return typeof staff.categoryId === "string" ? "Unavailable category" : staff.categoryId?.name ?? "Unavailable category";
}

function statusClass(status: string) {
  return status.toLowerCase();
}

export default function StaffManagementPage() {
  const [staff, setStaff] = useState<AdminStaffRecord[]>([]);
  const [categories, setCategories] = useState<AdminStaffCategory[]>([]);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [form, setForm] = useState<StaffForm>(emptyForm);
  const [editing, setEditing] = useState<AdminStaffRecord | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyStaffId, setBusyStaffId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const reload = useCallback(async () => {
    const [staffResult, categoryResult] = await Promise.all([
      getAdminStaff(),
      getAdminStaffCategories(),
    ]);
    setStaff(staffResult.staff);
    setCategories(categoryResult.categories);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getAdminStaff(), getAdminStaffCategories()])
      .then(([staffResult, categoryResult]) => {
        if (!active) return;
        setStaff(staffResult.staff);
        setCategories(categoryResult.categories);
        setError("");
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Could not load staff.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const filteredStaff = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return staff.filter((member) => {
      const matchesQuery = `${member.staffId} ${member.fullName}`.toLocaleLowerCase().includes(normalizedQuery);
      const matchesCategory = categoryFilter === "All categories" || categoryIdFor(member) === categoryFilter;
      const matchesStatus = statusFilter === "All statuses" || member.status === statusFilter;
      return matchesQuery && matchesCategory && matchesStatus;
    });
  }, [categoryFilter, query, staff, statusFilter]);

  function startCreate() {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
    setNotice("");
    setError("");
  }

  function startEdit(member: AdminStaffRecord) {
    setEditing(member);
    setForm({
      fullName: member.fullName,
      phone: member.phone,
      address: member.address,
      categoryId: categoryIdFor(member),
      status: member.status,
    });
    setShowForm(true);
    setNotice("");
    setError("");
  }

  async function submitForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    setNotice("");
    if (editing?.status === "Active" && form.status === "Inactive" &&
        !window.confirm("Deactivate this staff member? Active assignments must be removed or reassigned first.")) {
      setIsSubmitting(false);
      return;
    }

    try {
      if (editing) {
        await updateAdminStaff(editing._id, form);
      } else {
        await createAdminStaff(form);
      }
      await reload();
      setShowForm(false);
      setEditing(null);
      setForm(emptyForm);
      setNotice(editing ? "Staff member updated." : "Staff member added.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not save this staff member.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function toggleStatus(member: AdminStaffRecord) {
    const nextStatus = member.status === "Active" ? "Inactive" : "Active";
    if (nextStatus === "Inactive" &&
        !window.confirm("Deactivate this staff member? Active assignments must be removed or reassigned first.")) {
      return;
    }
    setBusyStaffId(member._id);
    setError("");
    setNotice("");
    try {
      await updateAdminStaff(member._id, { status: nextStatus });
      await reload();
      setNotice(nextStatus === "Inactive" ? "Staff member deactivated." : "Staff member activated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update staff status.");
    } finally {
      setBusyStaffId("");
    }
  }

  async function deleteStaff(member: AdminStaffRecord) {
    if (!window.confirm(`Deactivate ${member.fullName}? Booking history will be preserved.`)) return;
    setBusyStaffId(member._id);
    setError("");
    setNotice("");
    try {
      const result = await deleteAdminStaff(member._id);
      await reload();
      setNotice(result.message);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not deactivate this staff member.");
    } finally {
      setBusyStaffId("");
    }
  }

  const categoryChoices = categories.filter((category) =>
    category.status === "Active" || category._id === form.categoryId,
  );

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">WORKFORCE</span>
          <h1>Staff Management</h1>
          <p>Manage individual staff members available for booking assignments.</p>
        </div>
        <button className="admin-button" onClick={startCreate} type="button">
          <CirclePlus size={16} /> Add staff
        </button>
      </div>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      {showForm && (
        <form className="admin-card staff-form" onSubmit={(event) => void submitForm(event)}>
          <div className="staff-form-heading">
            <h2>{editing ? "Edit staff member" : "Add staff member"}</h2>
            <button aria-label="Close form" className="staff-close-button" onClick={() => setShowForm(false)} type="button">
              <X size={17} />
            </button>
          </div>
          <label htmlFor="staff-id">Staff ID</label>
          <input id="staff-id" readOnly value={editing?.staffId ?? "Automatically generated when saved"} />
          <label htmlFor="staff-name">Full name</label>
          <input id="staff-name" maxLength={100} onChange={(event) => setForm({ ...form, fullName: event.target.value })} required value={form.fullName} />
          <label htmlFor="staff-phone">Phone number</label>
          <input autoComplete="tel" id="staff-phone" maxLength={30} onChange={(event) => setForm({ ...form, phone: event.target.value })} pattern="[+0-9() -]{7,30}" required title="Use 7 to 30 digits, spaces, or phone punctuation." value={form.phone} />
          <label htmlFor="staff-address">Address</label>
          <textarea id="staff-address" maxLength={300} onChange={(event) => setForm({ ...form, address: event.target.value })} required rows={2} value={form.address} />
          <label htmlFor="staff-category">Service category</label>
          <select id="staff-category" onChange={(event) => setForm({ ...form, categoryId: event.target.value })} required value={form.categoryId}>
            <option value="">Select a category</option>
            {categoryChoices.map((category) => <option key={category._id} value={category._id}>{category.name}{category.status === "Inactive" ? " (Inactive)" : ""}</option>)}
          </select>
          <label htmlFor="staff-status">Status</label>
          <select id="staff-status" onChange={(event) => setForm({ ...form, status: event.target.value as StaffForm["status"] })} value={form.status}>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <div className="staff-form-actions">
            <button className="admin-button" disabled={isSubmitting} type="submit">{isSubmitting ? "Saving…" : editing ? "Save changes" : "Add staff"}</button>
            <button className="admin-button admin-button-outline" onClick={() => setShowForm(false)} type="button">Cancel</button>
          </div>
        </form>
      )}

      <div className="admin-card admin-table-card">
        <div className="admin-table-toolbar staff-table-toolbar">
          <div>
            <h2>Staff directory</h2>
            <span>{staff.length} staff members</span>
          </div>
          <div className="admin-table-tools">
            <label className="admin-table-search">
              <Search size={16} />
              <input aria-label="Search staff by name or Staff ID" onChange={(event) => setQuery(event.target.value)} placeholder="Search name or Staff ID" value={query} />
            </label>
            <label className="admin-filter">
              <select aria-label="Filter staff by category" onChange={(event) => setCategoryFilter(event.target.value)} value={categoryFilter}>
                <option>All categories</option>
                {categories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
              </select>
            </label>
            <label className="admin-filter">
              <select aria-label="Filter staff by status" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
                <option>All statuses</option>
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </label>
          </div>
        </div>
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead><tr><th>Staff ID</th><th>Staff member</th><th>Service category</th><th>Address</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {filteredStaff.map((member) => (
                <tr key={member._id}>
                  <td><span className="admin-record-id">{member.staffId}</span></td>
                  <td><span className="admin-table-primary">{member.fullName}</span><span className="admin-table-secondary">{member.phone}</span></td>
                  <td>{categoryNameFor(member)}</td>
                  <td className="staff-address-cell">{member.address}</td>
                  <td><span className={`admin-status status-${statusClass(member.status)}`}><i />{member.status}</span></td>
                  <td className="admin-table-actions">
                    <button aria-label={`Edit ${member.fullName}`} className="admin-table-action" onClick={() => startEdit(member)} title="Edit staff" type="button"><Pencil size={14} /></button>
                    <button aria-label={`${member.status === "Active" ? "Deactivate" : "Activate"} ${member.fullName}`} className="admin-table-action" disabled={busyStaffId === member._id} onClick={() => void toggleStatus(member)} title={member.status === "Active" ? "Deactivate staff" : "Activate staff"} type="button"><Users size={14} /></button>
                    <button aria-label={`Delete ${member.fullName}`} className="admin-table-action is-delete" disabled={busyStaffId === member._id} onClick={() => void deleteStaff(member)} title="Deactivate and preserve history" type="button"><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {isLoading && <div className="admin-table-empty">Loading staff…</div>}
        {!isLoading && !error && staff.length === 0 && <div className="admin-table-empty">No staff members yet. Add a staff member to begin assigning bookings.</div>}
        {!isLoading && staff.length > 0 && filteredStaff.length === 0 && <div className="admin-table-empty">No staff match these search and filter settings.</div>}
      </div>
    </section>
  );
}
