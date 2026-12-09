import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import CategoryForm, { type CategoryDetail } from "../components/CategoryForm";
import CategoryCreatedView from "../views/CategoryCreatedView";

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const addInputClass =
  "w-full rounded-lg border border-[#333] bg-[#0a0a0a] px-3 py-2.5 text-sm text-white placeholder:text-neutral-600 focus:border-[#00e599]/40 focus:outline-none";
const addLabelClass = "mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-neutral-500";

export default function CategoryEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = !id || id === "new";

  const [category, setCategory] = useState<CategoryDetail | undefined>();
  const [createdId, setCreatedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(!isNew);
  const [deletingSubId, setDeletingSubId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [addName, setAddName] = useState("");
  const [addSlug, setAddSlug] = useState("");
  const [addSlugTouched, setAddSlugTouched] = useState(false);
  const [addSaving, setAddSaving] = useState(false);
  const [addError, setAddError] = useState<{ field: "name" | "slug"; message: string } | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (isNew) return;

    async function load() {
      try {
        const data = await api<{ category: CategoryDetail }>(`/admin/catalog/categories/${id}`);
        setCategory(data.category);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load category");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, isNew]);

  function closeAddForm() {
    setAdding(false);
    setAddName("");
    setAddSlug("");
    setAddSlugTouched(false);
    setAddError(null);
  }

  async function handleAddSubcategory(e: React.FormEvent) {
    e.preventDefault();
    const name = addName.trim();
    if (!name) {
      setAddError({ field: "name", message: "Name is required." });
      return;
    }
    const slug = slugify(addSlug) || slugify(name);
    if (!slug) {
      setAddError({ field: "slug", message: "Slug is required." });
      return;
    }
    if (category?.subcategories?.some((s) => s.slug === slug)) {
      setAddError({
        field: "slug",
        message: `A subcategory with the slug "${slug}" already exists under ${category.label}.`,
      });
      return;
    }

    setAddSaving(true);
    setAddError(null);
    try {
      await api("/admin/catalog/subcategories", {
        method: "POST",
        body: JSON.stringify({ categoryId: Number(id), label: name, slug }),
      });
      const data = await api<{ category: CategoryDetail }>(`/admin/catalog/categories/${id}`);
      setCategory(data.category);
      setNotice(`Subcategory "${name}" added.`);
      closeAddForm();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to add subcategory";
      setAddError({ field: /slug/i.test(message) ? "slug" : "name", message });
    } finally {
      setAddSaving(false);
    }
  }

  async function handleDeleteSubcategory(subId: number, label: string, productCount: number) {
    if (
      !confirm(
        productCount > 0
          ? `"${label}" has ${productCount} product(s). Reassign them before deleting.`
          : `Delete subcategory "${label}"? This cannot be undone.`
      )
    ) {
      return;
    }
    if (productCount > 0) return;

    setDeletingSubId(subId);
    setError("");
    try {
      await api(`/admin/catalog/subcategories/${subId}`, { method: "DELETE" });
      const data = await api<{ category: CategoryDetail }>(`/admin/catalog/categories/${id}`);
      setCategory(data.category);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cannot delete subcategory");
    } finally {
      setDeletingSubId(null);
    }
  }

  if (createdId) {
    return <CategoryCreatedView entityId={String(createdId)} />;
  }

  if (loading) {
    return <div className="p-8 text-sm text-neutral-500">Loading…</div>;
  }

  if (error) {
    return (
      <div className="p-8">
        <p className="text-sm text-red-400">{error}</p>
        <button
          type="button"
          onClick={() => navigate("/categories")}
          className="mt-4 text-xs text-neutral-500 hover:text-white"
        >
          Back to categories
        </button>
      </div>
    );
  }

  if (!isNew && !category) {
    return (
      <div className="p-8 text-sm text-neutral-500">
        Category not found.{" "}
        <Link to="/categories" className="text-[#00e599] hover:underline">
          Back to list
        </Link>
      </div>
    );
  }

  return (
    <div className="p-8">
      <Link
        to="/categories"
        className="mb-6 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-500 hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Categories
      </Link>

      <h1 className="text-xl font-semibold text-white">
        {isNew ? "Add category" : "Edit category"}
      </h1>
      <p className="mt-1 text-sm text-neutral-500">
        {isNew ? "Create a new product category" : category?.label}
      </p>

      <CategoryForm
        category={category}
        mode={isNew ? "create" : "edit"}
        onCreated={setCreatedId}
      />

      {!isNew && category && (
        <div className="mt-8 rounded-xl border border-[#262626] bg-[#111111] p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Subcategories</h2>
              <p className="mt-1 text-xs text-neutral-500">
                {category.subcategories?.length ?? 0} under {category.label}.
              </p>
            </div>
            {!adding && (
              <button
                type="button"
                onClick={() => {
                  setNotice("");
                  setAdding(true);
                }}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#00e599] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#00cc88]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add subcategory
              </button>
            )}
          </div>

          {notice && (
            <p
              role="status"
              className="mt-4 rounded-lg border border-[#00e599]/30 bg-[#00e599]/10 px-4 py-3 text-sm text-[#00e599]"
            >
              {notice}
            </p>
          )}

          {adding && (
            <form
              onSubmit={handleAddSubcategory}
              className="mt-4 space-y-4 rounded-lg border border-[#262626] bg-[#0a0a0a] p-4"
            >
              <div>
                <label className={addLabelClass} htmlFor="add-sub-name">
                  Name
                </label>
                <input
                  id="add-sub-name"
                  autoFocus
                  value={addName}
                  onChange={(e) => {
                    setAddName(e.target.value);
                    if (!addSlugTouched) setAddSlug(slugify(e.target.value));
                    if (addError?.field === "name") setAddError(null);
                  }}
                  className={addInputClass}
                />
                {addError?.field === "name" && (
                  <p className="mt-1.5 text-xs text-red-400">{addError.message}</p>
                )}
              </div>
              <div>
                <label className={addLabelClass} htmlFor="add-sub-slug">
                  Slug
                </label>
                <input
                  id="add-sub-slug"
                  value={addSlug}
                  onChange={(e) => {
                    setAddSlugTouched(true);
                    setAddSlug(e.target.value);
                    if (addError?.field === "slug") setAddError(null);
                  }}
                  placeholder={slugify(addName) || "subcategory-slug"}
                  className={`${addInputClass} font-mono text-xs`}
                />
                {addError?.field === "slug" && (
                  <p className="mt-1.5 text-xs text-red-400">{addError.message}</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={addSaving}
                  className="rounded-lg bg-[#00e599] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#00cc88] disabled:opacity-50"
                >
                  {addSaving ? "Saving…" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={closeAddForm}
                  disabled={addSaving}
                  className="text-xs font-bold uppercase tracking-wider text-neutral-500 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {category.subcategories && category.subcategories.length > 0 ? (
            <ul className="mt-4 divide-y divide-[#262626] rounded-lg border border-[#262626] bg-[#0a0a0a]">
              {category.subcategories.map((sub) => (
                <li
                  key={sub.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <div>
                    <Link
                      to={`/subcategories/${sub.id}/edit`}
                      className="text-sm font-medium text-white hover:text-[#00e599] hover:underline"
                    >
                      {sub.label}
                    </Link>
                    <span className="ml-2 font-mono text-[10px] text-neutral-600">{sub.slug}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    {sub.productCount > 0 ? (
                      <Link
                        to={`/products?subcategoryId=${sub.id}`}
                        className="text-[10px] font-bold uppercase tracking-wider text-[#00e599] hover:underline"
                      >
                        {sub.productCount} product{sub.productCount === 1 ? "" : "s"}
                      </Link>
                    ) : (
                      <span className="text-[10px] uppercase tracking-wider text-neutral-600">
                        0 products
                      </span>
                    )}
                    <Link
                      to={`/subcategories/${sub.id}/edit`}
                      className="text-neutral-500 hover:text-white"
                      title="Edit"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteSubcategory(sub.id, sub.label, sub.productCount)
                      }
                      disabled={deletingSubId === sub.id}
                      className="text-red-400/70 hover:text-red-400 disabled:opacity-50"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-neutral-500">No subcategories yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
