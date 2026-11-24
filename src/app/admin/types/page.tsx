import { asc } from "drizzle-orm";
import { db } from "@/db";
import { contributionTypes } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { addType, toggleType } from "../actions";

export const metadata = { title: "Contribution types" };

export default async function AdminTypesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; added?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const types = db
    .select()
    .from(contributionTypes)
    .orderBy(asc(contributionTypes.sortOrder), asc(contributionTypes.name))
    .all();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Contribution types
        </h1>
        <p className="muted mt-1">
          These are the options in the contribution page dropdown. Deactivating a
          type hides it from new contributions without changing history.
        </p>
      </div>

      {params.added === "1" ? (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">
          Contribution type added.
        </div>
      ) : null}
      {params.error === "duplicate" ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          A type with that name already exists.
        </div>
      ) : null}
      {params.error === "name" ? (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          Enter a name of at least 2 characters.
        </div>
      ) : null}

      <section className="card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-5 py-3 font-semibold">Order</th>
              <th className="px-5 py-3 font-semibold">Name</th>
              <th className="px-5 py-3 font-semibold">Status</th>
              <th className="px-5 py-3 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {types.map((type) => (
              <tr key={type.id}>
                <td className="px-5 py-3 text-slate-600 dark:text-slate-400">{type.sortOrder}</td>
                <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">{type.name}</td>
                <td className="px-5 py-3">
                  <span
                    className={`badge ${
                      type.active
                        ? "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200"
                        : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {type.active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-5 py-3 text-right">
                  <form action={toggleType} className="inline">
                    <input type="hidden" name="id" value={type.id} />
                    <input type="hidden" name="active" value={type.active ? "0" : "1"} />
                    <button type="submit" className="text-sm font-semibold text-blue-900 dark:text-blue-400 hover:underline">
                      {type.active ? "Deactivate" : "Activate"}
                    </button>
                  </form>
                </td>
              </tr>
            ))}
            {types.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-slate-500 dark:text-slate-400">
                  No types yet. Add one below.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>

      <section className="card p-6">
        <h2 className="section-title">Add a type</h2>
        <form action={addType} className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <label className="label" htmlFor="name">
              Name
            </label>
            <input id="name" name="name" className="input" required maxLength={200} />
          </div>
          <div className="w-28">
            <label className="label" htmlFor="sortOrder">
              Order
            </label>
            <input
              id="sortOrder"
              name="sortOrder"
              type="number"
              className="input"
              defaultValue={types.length * 10}
            />
          </div>
          <button type="submit" className="btn-primary">
            Add type
          </button>
        </form>
      </section>
    </div>
  );
}
