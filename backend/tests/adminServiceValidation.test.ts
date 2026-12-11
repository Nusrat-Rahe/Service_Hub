import assert from "node:assert/strict";
import test from "node:test";
import { parseSubcategoryInputs, subcategorySlug } from "../src/adminServiceValidation";

test("parses and normalizes a list of priced sub-categories", () => {
  assert.deepEqual(
    parseSubcategoryInputs(JSON.stringify([
      { name: " Bathroom Cleaning ", description: " Full bathroom clean ", price: 1250 },
      { name: "Kitchen Cleaning", description: "Kitchen surfaces", price: 900 },
    ])),
    [
      { name: "Bathroom Cleaning", description: "Full bathroom clean", price: 1250 },
      { name: "Kitchen Cleaning", description: "Kitchen surfaces", price: 900 },
    ],
  );
});

test("rejects empty, invalid, and duplicate sub-category lists", () => {
  assert.equal(parseSubcategoryInputs("not-json"), null);
  assert.equal(parseSubcategoryInputs([]), null);
  assert.equal(parseSubcategoryInputs([{ name: "Cleaning", description: "Clean", price: -1 }]), null);
  assert.equal(
    parseSubcategoryInputs([
      { name: "Cleaning", description: "First", price: 10 },
      { name: " cleaning ", description: "Duplicate", price: 15 },
    ]),
    null,
  );
});

test("creates URL-safe slugs and a fallback for non-Latin names", () => {
  assert.equal(subcategorySlug("Bathroom Cleaning", "12345678"), "bathroom-cleaning");
  assert.equal(subcategorySlug("পরিষ্কার", "12345678"), "subcategory-12345678");
});
