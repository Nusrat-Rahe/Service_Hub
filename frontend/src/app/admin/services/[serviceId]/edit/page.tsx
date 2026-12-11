"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { FormEvent } from "react";
import { getAdminService, getServiceImageUrl, updateAdminService, type AdminServiceRecord } from "@/lib/api";
import AdminRoute from "../../../AdminRoute";

function EditMainServiceContent() {
  const { serviceId } = useParams<{ serviceId: string }>();
  const router = useRouter();
  const [service, setService] = useState<AdminServiceRecord | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    getAdminService(serviceId)
      .then(({ service: record }) => {
        if (!active) return;
        setService(record);
        setName(record.name);
        setDescription(record.description);
      })
      .catch((requestError: unknown) => { if (active) setError(requestError instanceof Error ? requestError.message : "Could not load the service."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [serviceId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const formData = new FormData();
    formData.append("name", name.trim());
    formData.append("description", description.trim());
    if (image) formData.append("image", image);
    setIsSubmitting(true);
    try {
      await updateAdminService(serviceId, formData);
      router.push("/admin/services");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update the main service.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="admin-page">
      <Link className="admin-service-back" href="/admin/services"><ArrowLeft size={16} /> Service Management</Link>
      <div className="admin-page-heading">
        <div><span className="admin-eyebrow">EDIT MAIN SERVICE</span><h1>Edit Service</h1><p>Update the main service details and image.</p></div>
      </div>
      <form className="admin-card admin-service-form" onSubmit={submit}>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        {isLoading ? <p role="status">Loading service details…</p> : service && (
          <>
            <div className="admin-service-form-grid">
              <label>Main Service Name<input maxLength={100} onChange={(event) => setName(event.target.value)} required value={name} /></label>
              <label className="admin-service-form-wide">Main Service Description<textarea maxLength={1000} onChange={(event) => setDescription(event.target.value)} required rows={4} value={description} /></label>
              {service.image && <div className="admin-service-current-image"><span>Current image</span><div style={{ backgroundImage: `url("${getServiceImageUrl(service.image)}")` }} /></div>}
              <label className="admin-service-form-wide">Replace Main Service Image<input accept="image/jpeg,image/png,image/webp" onChange={(event) => setImage(event.target.files?.[0] ?? null)} type="file" /><small>Optional. JPEG, PNG, or WebP; maximum 5 MB. Sub-categories do not have images.</small></label>
            </div>
            <div className="admin-service-form-actions">
              <button className="admin-button" disabled={isSubmitting} type="submit">{isSubmitting ? "Saving…" : "Save Changes"}</button>
              <Link className="admin-button admin-button-outline" href="/admin/services">Cancel</Link>
            </div>
          </>
        )}
      </form>
    </section>
  );
}

export default function EditMainServicePage() {
  return <AdminRoute><EditMainServiceContent /></AdminRoute>;
}
