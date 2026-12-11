export type SubcategoryInput = {
  name: string;
  description: string;
  price: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseSubcategoryInputs(value: unknown): SubcategoryInput[] | null {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 50) return null;

  const inputs: SubcategoryInput[] = [];
  const names = new Set<string>();
  for (const value of parsed) {
    if (
      !isRecord(value) ||
      typeof value.name !== "string" ||
      !value.name.trim() ||
      value.name.trim().length > 100 ||
      typeof value.description !== "string" ||
      !value.description.trim() ||
      value.description.trim().length > 1000 ||
      typeof value.price !== "number" ||
      !Number.isFinite(value.price) ||
      value.price < 0
    ) {
      return null;
    }
    const name = value.name.trim();
    const key = name.toLocaleLowerCase();
    if (names.has(key)) return null;
    names.add(key);
    inputs.push({ name, description: value.description.trim(), price: value.price });
  }
  return inputs;
}

export function subcategorySlug(name: string, fallback: string): string {
  const slug = name
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
  return slug || `subcategory-${fallback}`;
}
