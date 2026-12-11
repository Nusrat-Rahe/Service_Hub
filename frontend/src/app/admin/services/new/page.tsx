"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, CirclePlus, Trash2 } from "lucide-react";
import type { FormEvent } from "react";
import { createAdminService } from "@/lib/api";
import AdminRoute from "../../AdminRoute";

type SubcategoryDraft = { name: string; description: string; price: string };

function NewMainServiceContent() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [subcategories, setSubcategories] = useState<SubcategoryDraft[]>([
    { name: "", description: "", price: "" },
  ]);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateSubcategory(index: number, field: keyof SubcategoryDraft, value: string) {
    setSubcategories((current) => current.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [field]: value } : item,
    ));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const parsedSubcategories = subcategories.map((subcategory) => ({
      name: subcategory.name.trim(),
      description: subcategory.description.trim(),
      price: Number(subcategory.price),
    }));
    if (!image) {
      setError("Choose an image for the main service.");
      return;
    }
    if (parsedSubcategories.some((subcategory, index) =>
      !subcategory.name ||
      !subcategory.description ||
      subcategories[index].price.trim() === "" ||
      !Number.isFinite(subcategory.price) ||
      subcategory.price < 0,
    )) {
      setError("Complete each sub-category name, description, and valid price.");
      return;
    }

    const formData = new FormData();
    formData.append("name", name.trim());
    formData.append("description", description.trim());
    formData.append("image", image);
    formData.append("subcategories", JSON.stringify(parsedSubcategories));
    setIsSubmitting(true);
    try {
      await createAdminService(formData);
      router.push("/admin/services");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create the main service.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="admin-page">
      <Link className="admin-service-back" href="/admin/services"><ArrowLeft size={16} /> Service Management</Link>
      <div className="admin-page-heading">
        <div><span className="admin-eyebrow">NEW MAIN SERVICE</span><h1>Add New Service</h1><p>Create a main service and add its sub-categories in one step.</p></div>
      </div>
      <form className="admin-card admin-service-form" onSubmit={submit}>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <div className="admin-service-form-grid">
          <label>Main Service Name<input maxLength={100} onChange={(event) => setName(event.target.value)} required value={name} /></label>
          <label className="admin-service-form-wide">Main Service Description<textarea maxLength={1000} onChange={(event) => setDescription(event.target.value)} required rows={3} value={description} /></label>
          <label className="admin-service-form-wide">Main Service Image<input accept="image/jpeg,image/png,image/webp" onChange={(event) => setImage(event.target.files?.[0] ?? null)} required type="file" /><small>JPEG, PNG, or WebP; maximum 5 MB. Only the main service has an image.</small></label>
        </div>

        <div className="admin-service-subcategory-editor">
          <div className="admin-service-subcategories-heading"><div><h2>Sub-categories</h2><p>Add one or more service options under this main service.</p></div><button className="admin-button admin-button-outline" onClick={() => setSubcategories((current) => [...current, { name: "", description: "", price: "" }])} type="button"><CirclePlus size={15} /> Add Sub-category</button></div>
          {subcategories.map((subcategory, index) => (
            <fieldset className="admin-service-subcategory-fieldset" key={index}>
              <legend>Sub-category {index + 1}</legend>
              {subcategories.length > 1 && <button aria-label={`Remove sub-category ${index + 1}`} className="admin-table-action is-delete admin-service-remove-draft" onClick={() => setSubcategories((current) => current.filter((_, itemIndex) => itemIndex !== index))} type="button"><Trash2 size={15} /></button>}
              <div className="admin-service-form-grid">
                <label>Name<input maxLength={100} onChange={(event) => updateSubcategory(index, "name", event.target.value)} required value={subcategory.name} /></label>
                <label>Price (৳)<input min="0" onChange={(event) => updateSubcategory(index, "price", event.target.value)} required step="0.01" type="number" value={subcategory.price} /></label>
                <label className="admin-service-form-wide">Description<textarea maxLength={1000} onChange={(event) => updateSubcategory(index, "description", event.target.value)} required rows={2} value={subcategory.description} /></label>
              </div>
            </fieldset>
          ))}
        </div>
        <div className="admin-service-form-actions">
          <button className="admin-button" disabled={isSubmitting} type="submit">{isSubmitting ? "Saving…" : "Save New Service"}</button>
          <Link className="admin-button admin-button-outline" href="/admin/services">Cancel</Link>
        </div>
      </form>
    </section>
  );
}

export default function NewMainServicePage() {
  return <AdminRoute><NewMainServiceContent /></AdminRoute>;
}
