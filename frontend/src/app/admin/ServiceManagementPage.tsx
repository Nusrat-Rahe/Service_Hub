"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUpRight, CirclePlus, Pencil, Plus, Power, Trash2 } from "lucide-react";
import type { FormEvent } from "react";
import {
  deleteAdminService,
  deactivateAdminSubcategory,
  getAdminServices,
  getAdminSubcategories,
  getServiceImageUrl,
  updateAdminService,
  updateAdminSubcategory,
  type AdminServiceRecord,
  type AdminSubcategoryRecord,
} from "@/lib/api";
import { formatMoney } from "@/lib/money";

export default function ServiceManagementPage() {
  const [services, setServices] = useState<AdminServiceRecord[]>([]);
  const [subcategories, setSubcategories] = useState<Record<string, AdminSubcategoryRecord[]>>({});
  const [expandedService, setExpandedService] = useState("");
  const [editingSubcategory, setEditingSubcategory] = useState<AdminSubcategoryRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const reloadServices = useCallback(async () => {
    const result = await getAdminServices();
    setServices(result.services);
  }, []);

  useEffect(() => {
    let active = true;
    getAdminServices()
      .then(({ services: records }) => { if (active) setServices(records); })
      .catch((error: unknown) => {
        if (active) setNotice(error instanceof Error ? error.message : "Could not load services.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  async function toggleSubcategories(serviceId: string) {
    if (expandedService === serviceId) {
      setExpandedService("");
      setEditingSubcategory(null);
      return;
    }
    setExpandedService(serviceId);
    setEditingSubcategory(null);
    if (subcategories[serviceId]) return;
    try {
      const result = await getAdminSubcategories(serviceId);
      setSubcategories((current) => ({ ...current, [serviceId]: result.subcategories }));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load sub-categories.");
    }
  }

  async function refreshSubcategories(serviceId: string) {
    const result = await getAdminSubcategories(serviceId);
    setSubcategories((current) => ({ ...current, [serviceId]: result.subcategories }));
  }

  async function changeServiceStatus(service: AdminServiceRecord) {
    const formData = new FormData();
    formData.append("status", service.status === "Active" ? "Inactive" : "Active");
    try {
      await updateAdminService(service._id, formData);
      await reloadServices();
      setNotice(service.status === "Active" ? "Service deactivated." : "Service activated.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update service status.");
    }
  }

  async function removeService(service: AdminServiceRecord) {
    if (!window.confirm(`Permanently delete ${service.name} and its sub-categories? Services with booking history cannot be deleted.`)) return;
    try {
      await deleteAdminService(service._id);
      await reloadServices();
      setNotice(`${service.name} and its sub-categories were deleted.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not delete service.");
    }
  }

  async function saveSubcategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingSubcategory || !expandedService) return;
    const formData = new FormData(event.currentTarget);
    const price = Number(formData.get("price"));
    if (!Number.isFinite(price) || price < 0) {
      setNotice("Enter a valid sub-category price.");
      return;
    }
    setIsSubmitting(true);
    try {
      await updateAdminSubcategory(expandedService, editingSubcategory._id, {
        name: String(formData.get("name") ?? "").trim(),
        description: String(formData.get("description") ?? "").trim(),
        price,
      });
      await refreshSubcategories(expandedService);
      await reloadServices();
      setEditingSubcategory(null);
      setNotice("Sub-category updated.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update sub-category.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function changeSubcategoryStatus(serviceId: string, subcategory: AdminSubcategoryRecord) {
    if (subcategory.status === "Active" && !window.confirm(`Deactivate ${subcategory.name}? Existing bookings will be preserved.`)) return;
    try {
      if (subcategory.status === "Active") {
        await deactivateAdminSubcategory(serviceId, subcategory._id);
      } else {
        await updateAdminSubcategory(serviceId, subcategory._id, { status: "Active" });
      }
      await refreshSubcategories(serviceId);
      await reloadServices();
      setNotice(subcategory.status === "Active" ? "Sub-category deactivated." : "Sub-category activated.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update sub-category status.");
    }
  }

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">CATALOG</span>
          <h1>Service Management</h1>
          <p>Manage main services separately from their sub-categories.</p>
        </div>
        <Link className="admin-button" href="/admin/services/new"><CirclePlus size={17} /> Add New Service</Link>
      </div>

      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {isLoading ? (
        <div className="admin-card admin-services-empty" role="status">Loading main services…</div>
      ) : services.length === 0 ? (
        <div className="admin-card admin-services-empty">
          <h2>No main services yet</h2>
          <p>Add a main service and its first sub-categories.</p>
          <Link className="admin-button" href="/admin/services/new"><CirclePlus size={16} /> Add New Service</Link>
        </div>
      ) : (
        <div className="admin-service-list">
          {services.map((service) => {
            const imageUrl = getServiceImageUrl(service.image);
            const isExpanded = expandedService === service._id;
            return (
              <article className="admin-card admin-service-card" key={service._id}>
                <div className="admin-service-card-main">
                  <div
                    aria-hidden="true"
                    className="admin-service-image"
                    style={imageUrl ? { backgroundImage: `url("${imageUrl}")` } : undefined}
                  />
                  <div className="admin-service-copy">
                    <div className="admin-service-title-row">
                      <h2>{service.name}</h2>
                      <span className={`admin-status status-${service.status.toLowerCase()}`}><i />{service.status}</span>
                    </div>
                    <p>{service.description}</p>
                    <span className="admin-service-price">Starting at {formatMoney(service.price)}</span>
                  </div>
                  <div className="admin-service-actions">
                    <button className="admin-button admin-button-outline" onClick={() => void toggleSubcategories(service._id)} type="button">
                      {isExpanded ? <ArrowUpRight size={15} /> : <ArrowDown size={15} />}
                      {isExpanded ? "Hide Sub-categories" : "View Sub-categories"}
                    </button>
                    <Link className="admin-button admin-button-outline" href={`/admin/services/${service._id}/sub-services/add`}>
                      <Plus size={15} /> Add Sub-category
                    </Link>
                    <Link aria-label={`Edit ${service.name}`} className="admin-table-action" href={`/admin/services/${service._id}/edit`} title="Edit main service">
                      <Pencil size={15} />
                    </Link>
                    <button aria-label={service.status === "Active" ? `Deactivate ${service.name}` : `Activate ${service.name}`} className="admin-button admin-button-outline" onClick={() => void changeServiceStatus(service)} title={service.status === "Active" ? "Deactivate main service" : "Activate main service"} type="button">
                      <Power size={15} />{service.status === "Active" ? "Deactivate" : "Activate"}
                    </button>
                    <button aria-label={`Delete ${service.name}`} className="admin-table-action is-delete" onClick={() => void removeService(service)} title="Delete main service" type="button">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="admin-service-subcategories">
                    <div className="admin-service-subcategories-heading">
                      <h3>Sub-categories</h3>
                      <span>{subcategories[service._id]?.length ?? 0} total</span>
                    </div>
                    {!subcategories[service._id] ? (
                      <p role="status">Loading sub-categories…</p>
                    ) : subcategories[service._id].length === 0 ? (
                      <p>This main service has no sub-categories yet.</p>
                    ) : (
                      subcategories[service._id].map((subcategory) => (
                        <div className="admin-subcategory-row" key={subcategory._id}>
                          {editingSubcategory?._id === subcategory._id ? (
                            <form className="admin-subcategory-edit" onSubmit={saveSubcategory}>
                              <label>Name<input defaultValue={subcategory.name} maxLength={100} name="name" required /></label>
                              <label>Description<textarea defaultValue={subcategory.description} maxLength={1000} name="description" required /></label>
                              <label>Price (৳)<input defaultValue={subcategory.price ?? service.price} min="0" name="price" required step="0.01" type="number" /></label>
                              <div><button className="admin-button" disabled={isSubmitting} type="submit">{isSubmitting ? "Saving…" : "Save"}</button><button className="admin-button admin-button-outline" onClick={() => setEditingSubcategory(null)} type="button">Cancel</button></div>
                            </form>
                          ) : (
                            <>
                              <div className="admin-subcategory-copy">
                                <div><strong>{subcategory.name}</strong><span className={`admin-status status-${subcategory.status.toLowerCase()}`}><i />{subcategory.status}</span></div>
                                <p>{subcategory.description}</p>
                              </div>
                              <strong className="admin-subcategory-price">{formatMoney(subcategory.price ?? service.price)}</strong>
                              <div className="admin-subcategory-actions">
                                <button aria-label={`Edit ${subcategory.name}`} className="admin-table-action" onClick={() => setEditingSubcategory(subcategory)} title="Edit sub-category" type="button"><Pencil size={14} /></button>
                                <button className="admin-button admin-button-outline" onClick={() => void changeSubcategoryStatus(service._id, subcategory)} type="button">
                                  {subcategory.status === "Active" ? "Deactivate" : "Activate"}
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
