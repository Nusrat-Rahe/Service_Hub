"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { FormEvent } from "react";
import { createAdminSubcategory, getAdminService, type AdminServiceRecord } from "@/lib/api";
import AdminRoute from "../../../../AdminRoute";

function AddSubcategoryContent() {
  const { serviceId } = useParams<{ serviceId: string }>();
  const router = useRouter();
  const [service, setService] = useState<AdminServiceRecord | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    getAdminService(serviceId)
      .then(({ service: record }) => { if (active) setService(record); })
      .catch((requestError: unknown) => { if (active) setError(requestError instanceof Error ? requestError.message : "Could not load the parent service."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [serviceId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (price.trim() === "" || !Number.isFinite(Number(price)) || Number(price) < 0) {
      setError("Enter a valid sub-category price.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      await createAdminSubcategory(serviceId, {
        name: name.trim(),
        description: description.trim(),
        price: Number(price),
      });
      router.push("/admin/services");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not save this sub-category.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="admin-page">
      <Link className="admin-service-back" href="/admin/services"><ArrowLeft size={16} /> Service Management</Link>
      <div className="admin-page-heading">
        <div><span className="admin-eyebrow">ADD SUB-CATEGORY</span><h1>Add Sub-category</h1><p>Attach a new service option to an existing main service.</p></div>
      </div>
      <form className="admin-card admin-service-form" onSubmit={submit}>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <div className="admin-service-form-grid">
          <div className="admin-parent-service"><span>Parent Service</span><strong>{isLoading ? "Loading…" : service?.name ?? "Service unavailable"}</strong></div>
          <label>Sub-category Name<input maxLength={100} onChange={(event) => setName(event.target.value)} required value={name} /></label>
          <label>Price (৳)<input min="0" onChange={(event) => setPrice(event.target.value)} required step="0.01" type="number" value={price} /></label>
          <label className="admin-service-form-wide">Sub-category Description<textarea maxLength={1000} onChange={(event) => setDescription(event.target.value)} required rows={4} value={description} /></label>
        </div>
        <div className="admin-service-form-actions">
          <button className="admin-button" disabled={isSubmitting || isLoading || !service || service.status !== "Active"} type="submit">{isSubmitting ? "Saving…" : "Save Sub-category"}</button>
          <Link className="admin-button admin-button-outline" href="/admin/services">Cancel</Link>
        </div>
      </form>
    </section>
  );
}

export default function AddSubcategoryPage() {
  return <AdminRoute><AddSubcategoryContent /></AdminRoute>;
}
