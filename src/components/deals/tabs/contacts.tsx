"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { AtSign, Mail, Phone, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteContact, saveContact } from "@/actions/deals";
import { BrandAvatar, Empty } from "@/components/deals/bits";
import { DealsArt } from "@/components/deals/deals-art";
import { fmtDay } from "@/lib/deals/money";
import { type ContactView, STEP_LABELS } from "@/lib/deals/types";

const BLANK = { name: "", brand: "", role: "", email: "", phone: "", handle: "", notes: "" };

export function ContactsTab({ contacts }: { contacts: ContactView[] }) {
  const [q, setQ] = useState("");
  const [form, setForm] = useState<{ id?: string; v: typeof BLANK } | null>(null);
  const [, start] = useTransition();
  const shown = useMemo(() => contacts.filter((c) => !q.trim() || `${c.name} ${c.brand} ${c.role} ${c.email}`.toLowerCase().includes(q.trim().toLowerCase())), [contacts, q]);
  const byBrand = useMemo(() => { const m = new Map<string, ContactView[]>(); for (const c of shown) m.set(c.brand, [...(m.get(c.brand) ?? []), c]); return [...m.entries()]; }, [shown]);
  const save = () => start(async () => { const r = await saveContact(form!.v, form!.id); if (r.ok) setForm(null); else toast.error(r.error); });
  const set = (k: keyof typeof BLANK, v: string) => setForm((f) => (f ? { ...f, v: { ...f.v, [k]: v } } : f));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search contacts" placeholder="Search people and brands…" className="h-10 w-full rounded-lg border border-border bg-white pl-9 pr-3 text-sm outline-none focus:border-ink" /></div>
        <button onClick={() => setForm({ v: { ...BLANK } })} className="inline-flex h-10 items-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-white"><Plus className="size-4" />Add contact</button>
        <p className="text-sm text-muted-foreground">Or say “Zostel mein Priya S. hai, marketing”.</p>
      </div>

      {form && (
        <form onSubmit={(e) => { e.preventDefault(); save(); }} aria-label={form.id ? "Edit contact" : "New contact"} className="surface grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {([["name", "Name"], ["brand", "Brand"], ["role", "Role"], ["email", "Email"], ["phone", "Phone"], ["handle", "Instagram handle"]] as const).map(([k, label]) => (
            <label key={k} className="text-sm"><span className="mb-1 block text-muted-foreground">{label}</span><input value={form.v[k]} onChange={(e) => set(k, e.target.value)} aria-label={label} className="h-10 w-full rounded-lg border border-border px-3 outline-none focus:border-ink" /></label>
          ))}
          <label className="text-sm sm:col-span-2 lg:col-span-3"><span className="mb-1 block text-muted-foreground">Notes</span><input value={form.v.notes} onChange={(e) => set("notes", e.target.value)} aria-label="Notes" className="h-10 w-full rounded-lg border border-border px-3 outline-none focus:border-ink" /></label>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-3"><button type="submit" disabled={!form.v.name.trim() || !form.v.brand.trim()} className="rounded-lg bg-ink px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">Save contact</button><button type="button" onClick={() => setForm(null)} className="px-3 text-sm text-muted-foreground">Cancel</button></div>
        </form>
      )}

      {contacts.length === 0 && !form ? <div className="surface"><Empty art={<DealsArt />} title="No contacts yet" body="The people you deal with at each brand. They are added when you mention them, or you can add one yourself." /></div> : byBrand.map(([brand, list]) => (
        <section key={brand} aria-label={`${brand} contacts`}>
          <h2 className="mb-2 flex items-center gap-2 font-semibold text-ink"><BrandAvatar brand={brand} className="size-6 text-[10px]" />{brand}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((c) => (
              <article key={c.id} className="surface group p-4">
                <div className="flex items-start justify-between gap-2"><div><p className="font-semibold text-ink">{c.name}</p><p className="text-sm text-muted-foreground">{c.role || "No role yet"}</p></div>
                  <span className="flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100"><button onClick={() => setForm({ id: c.id, v: { name: c.name, brand: c.brand, role: c.role, email: c.email, phone: c.phone, handle: c.handle, notes: c.notes } })} className="rounded-md px-2 py-1 text-xs font-semibold text-violet hover:bg-accent">Edit</button><button aria-label={`Delete ${c.name}`} onClick={() => { if (window.confirm(`Delete ${c.name}?`)) start(async () => { await deleteContact(c.id); }); }} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-destructive"><Trash2 className="size-3.5" /></button></span></div>
                <ul className="mt-3 space-y-1 text-sm text-ink">
                  {c.email && <li className="flex items-center gap-2"><Mail className="size-3.5 text-muted-foreground" /><a href={`mailto:${c.email}`} className="truncate hover:underline">{c.email}</a></li>}
                  {c.phone && <li className="flex items-center gap-2"><Phone className="size-3.5 text-muted-foreground" />{c.phone}</li>}
                  {c.handle && <li className="flex items-center gap-2"><AtSign className="size-3.5 text-muted-foreground" />{c.handle.replace(/^@/, "")}</li>}
                </ul>
                {c.notes && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{c.notes}</p>}
                {c.deals.length > 0 && <p className="mt-3 flex flex-wrap gap-1.5">{c.deals.map((d) => <Link key={d.id} href={`/deals?deal=${d.id}`} className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-ink hover:bg-accent">{d.title} · {STEP_LABELS[d.step]}</Link>)}</p>}
                {c.lastContactOn && <p className="mt-2 text-xs text-muted-foreground">Last in touch {fmtDay(c.lastContactOn)}</p>}
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
