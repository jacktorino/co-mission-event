import { Head, router, useForm } from '@inertiajs/react';
import { Copy, Eye, Pencil, Plus, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import nica from '@/routes/platform/nica';
import faqRoutes from '@/routes/platform/nica/faqs';
import categoryRoutes from '@/routes/platform/nica/categories';

type Category = { id: number; category_name: string; description: string | null; status: string };
type Faq = {
    id: number;
    question: string;
    approved_answer: string;
    alternative_questions: string[];
    keywords: string[];
    category_id: number | null;
    category_name: string | null;
    related_module: string | null;
    status: 'draft' | 'approved' | 'archived';
    deleted_at: string | null;
    updated_at: string | null;
};
type Paginator = { data: Faq[]; total: number; current_page: number; last_page: number };
type Stats = { total: number; published: number; draft: number; archived: number; unanswered: number };
type FormData = {
    question: string;
    approved_answer: string;
    alternative_questions: string;
    keywords: string;
    category_id: number | '';
    related_module: string;
    status: 'draft' | 'approved' | 'archived';
};

const emptyForm: FormData = {
    question: '', approved_answer: '', alternative_questions: '', keywords: '',
    category_id: '', related_module: '', status: 'draft',
};

function statusLabel(status: Faq['status']): string {
    return status === 'approved' ? 'Published' : status[0].toUpperCase() + status.slice(1);
}

export default function NicaKnowledgeManager({
    faqs, categories, modules, stats, filters,
}: {
    faqs: Paginator;
    categories: Category[];
    modules: string[];
    stats: Stats;
    filters: { search: string; status: string; category_id: number | null; module: string };
}) {
    const [editingFaq, setEditingFaq] = useState<Faq | null>(null);
    const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
    const [previewFaq, setPreviewFaq] = useState<Faq | null>(null);
    const [showCategoryForm, setShowCategoryForm] = useState(false);
    const form = useForm<FormData>(emptyForm);
    const categoryForm = useForm({ category_name: '', description: '' });
    const filterForm = useForm(filters);

    function edit(faq: Faq): void {
        setEditingFaq(faq);
        form.setData({
            question: faq.question,
            approved_answer: faq.approved_answer,
            alternative_questions: faq.alternative_questions.join('\n'),
            keywords: faq.keywords.join(', '),
            category_id: faq.category_id ?? '',
            related_module: faq.related_module ?? '',
            status: faq.status,
        });
    }

    function resetEditor(): void {
        setEditingFaq(null);
        form.reset();
        form.clearErrors();
    }

    function submitFaq(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        const options = { onSuccess: resetEditor };
        if (editingFaq) {
            form.put(faqRoutes.update.url(editingFaq.id), options);
        } else {
            form.post(faqRoutes.store.url(), options);
        }
    }

    function submitFilters(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        router.get(nica.index.url(), filterForm.data, { preserveState: true, preserveScroll: true });
    }

    function action(url: string, method: 'post' | 'delete'): void {
        router.visit(url, { method, preserveScroll: true });
    }

    return (
        <>
            <Head title="Nica Knowledge Manager" />
            <main className="mx-auto grid w-full max-w-7xl gap-6 p-4 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <Heading title="Nica Knowledge Manager" description="Manage the approved answers Nica uses across the Event Management System." />
                    <div className="flex items-center gap-2 rounded-lg border bg-primary/5 px-3 py-2 text-sm text-primary"><ShieldCheck className="size-4" /> Superadmin only</div>
                </div>

                <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {([
                        ['Total FAQs', stats.total, ''], ['Published', stats.published, 'text-emerald-600'],
                        ['Drafts', stats.draft, 'text-amber-600'], ['Archived', stats.archived, 'text-muted-foreground'],
                        ['Unanswered', stats.unanswered, 'text-destructive'],
                    ] as const).map(([label, value, color]) => (
                        <div key={label} className="rounded-xl border bg-card p-4 shadow-xs"><p className="text-sm text-muted-foreground">{label}</p><p className={`mt-1 text-2xl font-semibold ${color}`}>{value}</p></div>
                    ))}
                </section>

                <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
                    <div className="grid gap-4">
                        <form onSubmit={submitFilters} className="flex flex-wrap items-end gap-3 rounded-xl border p-4">
                            <div className="min-w-56 flex-1"><Label htmlFor="faq-search">Search</Label><div className="relative mt-1"><Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" /><Input id="faq-search" className="pl-9" value={filterForm.data.search} onChange={(e) => filterForm.setData('search', e.target.value)} placeholder="Search questions or answers" /></div></div>
                            <div><Label htmlFor="faq-status">Status</Label><select id="faq-status" className="mt-1 h-9 rounded-md border bg-background px-3 text-sm" value={filterForm.data.status} onChange={(e) => filterForm.setData('status', e.target.value)}><option value="">All statuses</option><option value="approved">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select></div>
                            <div><Label htmlFor="faq-category">Category</Label><select id="faq-category" className="mt-1 h-9 rounded-md border bg-background px-3 text-sm" value={filterForm.data.category_id ?? ''} onChange={(e) => filterForm.setData('category_id', e.target.value ? Number(e.target.value) : null)}><option value="">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.category_name}</option>)}</select></div>
                            <div><Label htmlFor="faq-module">Module</Label><select id="faq-module" className="mt-1 h-9 rounded-md border bg-background px-3 text-sm" value={filterForm.data.module} onChange={(e) => filterForm.setData('module', e.target.value)}><option value="">All modules</option>{modules.map((module) => <option key={module} value={module}>{module}</option>)}</select></div>
                            <Button type="submit">Filter</Button>
                        </form>

                        <div className="grid gap-3">
                            {faqs.data.length === 0 ? <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">No FAQs match these filters.</div> : faqs.data.map((faq) => (
                                <article key={faq.id} className="rounded-xl border bg-card p-4 shadow-xs">
                                    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{faq.question}</h2><p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-muted-foreground">{faq.approved_answer}</p></div><span className="rounded-full border px-2.5 py-1 text-xs">{statusLabel(faq.status)}</span></div>
                                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground"><span>{faq.category_name ?? 'Uncategorized'}</span>{faq.related_module && <><span>·</span><span>{faq.related_module}</span></>}{faq.deleted_at && <><span>·</span><span>Deleted</span></>}</div>
                                    <div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => setPreviewFaq(faq)}><Eye /> Preview</Button><Button variant="outline" size="sm" onClick={() => edit(faq)}><Pencil /> Edit</Button><Button variant="outline" size="sm" onClick={() => action(faqRoutes.duplicate.url(faq.id), 'post')}><Copy /> Duplicate</Button>{faq.status === 'approved' ? <Button variant="outline" size="sm" onClick={() => action(faqRoutes.unpublish.url(faq.id), 'post')}>Unpublish</Button> : <Button size="sm" onClick={() => action(faqRoutes.publish.url(faq.id), 'post')}>Publish</Button>}<Button variant="outline" size="sm" onClick={() => action(faqRoutes.archive.url(faq.id), 'post')}><Trash2 /> Archive</Button><Button variant="ghost" size="sm" className="text-destructive" onClick={() => window.confirm('Delete this FAQ?') && action(faqRoutes.destroy.url(faq.id), 'delete')}>Delete</Button></div>
                                </article>
                            ))}
                        </div>
                    </div>

                    <aside className="grid content-start gap-4">
                        <form onSubmit={submitFaq} className="grid gap-4 rounded-xl border p-5">
                            <div className="flex items-start justify-between gap-2"><div><h2 className="font-semibold">{editingFaq ? 'Edit FAQ' : 'Create FAQ'}</h2><p className="text-sm text-muted-foreground">Approved answers become available immediately.</p></div>{editingFaq && <Button type="button" variant="ghost" size="icon" onClick={resetEditor}><X /></Button>}</div>
                            <div className="grid gap-2"><Label htmlFor="question">Question</Label><Input id="question" value={form.data.question} onChange={(e) => form.setData('question', e.target.value)} placeholder="How do I check attendees?" /></div>
                            <div className="grid gap-2"><Label htmlFor="answer">Approved answer</Label><textarea id="answer" value={form.data.approved_answer} onChange={(e) => form.setData('approved_answer', e.target.value)} placeholder="Write the answer Nica should provide…" className="min-h-36 rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" /></div>
                            <div className="grid gap-2"><Label htmlFor="alternatives">Alternative questions <span className="font-normal text-muted-foreground">(one per line)</span></Label><textarea id="alternatives" value={form.data.alternative_questions} onChange={(e) => form.setData('alternative_questions', e.target.value)} className="min-h-20 rounded-md border bg-background px-3 py-2 text-sm" /></div>
                            <div className="grid gap-2"><Label htmlFor="keywords">Keywords <span className="font-normal text-muted-foreground">(comma-separated)</span></Label><Input id="keywords" value={form.data.keywords} onChange={(e) => form.setData('keywords', e.target.value)} /></div>
                            <div className="grid gap-2"><Label htmlFor="editor-category">Category</Label><select id="editor-category" className="h-9 rounded-md border bg-background px-3 text-sm" value={form.data.category_id} onChange={(e) => form.setData('category_id', e.target.value ? Number(e.target.value) : '')}><option value="">No category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.category_name}</option>)}</select></div>
                            <div className="grid gap-2"><Label htmlFor="related-module">Related module</Label><Input id="related-module" value={form.data.related_module} onChange={(e) => form.setData('related_module', e.target.value)} placeholder="certificates, schedule, attendees" /></div>
                            <div className="grid gap-2"><Label htmlFor="editor-status">Publication status</Label><select id="editor-status" className="h-9 rounded-md border bg-background px-3 text-sm" value={form.data.status} onChange={(e) => form.setData('status', e.target.value as FormData['status'])}><option value="draft">Draft</option><option value="approved">Published</option><option value="archived">Archived</option></select></div>
                            <Button type="submit" disabled={form.processing}><Plus /> {editingFaq ? 'Save changes' : 'Create FAQ'}</Button>
                        </form>

                        <div className="grid gap-3 rounded-xl border p-5"><div className="flex items-center justify-between"><div><h2 className="font-semibold">Categories</h2><p className="text-sm text-muted-foreground">Organize approved knowledge.</p></div><Button variant="outline" size="sm" onClick={() => { setEditingCategoryId(null); categoryForm.reset(); setShowCategoryForm((value) => !value); }}><Plus /> Add</Button></div>{showCategoryForm && <form onSubmit={(e) => { e.preventDefault(); const options = { onSuccess: () => { categoryForm.reset(); setShowCategoryForm(false); setEditingCategoryId(null); } }; if (editingCategoryId) { categoryForm.put(categoryRoutes.update.url(editingCategoryId), options); } else { categoryForm.post(categoryRoutes.store.url(), options); } }} className="grid gap-2 border-t pt-3"><Input placeholder="Category name" value={categoryForm.data.category_name} onChange={(e) => categoryForm.setData('category_name', e.target.value)} /><Input placeholder="Description (optional)" value={categoryForm.data.description} onChange={(e) => categoryForm.setData('description', e.target.value)} /><Button size="sm" type="submit">{editingCategoryId ? 'Save category' : 'Add category'}</Button></form>}{categories.map((category) => <div key={category.id} className="flex items-center justify-between gap-2 text-sm"><span>{category.category_name}</span><div className="flex"><Button variant="ghost" size="sm" onClick={() => { setEditingCategoryId(category.id); categoryForm.setData({ category_name: category.category_name, description: category.description ?? '' }); setShowCategoryForm(true); }}><Pencil /></Button><Button variant="ghost" size="sm" className="text-destructive" onClick={() => window.confirm('Remove this category? FAQs will be preserved.') && action(categoryRoutes.destroy.url(category.id), 'delete')}><Trash2 /></Button></div></div>)}</div>
                    </aside>
                </section>
            </main>

            {previewFaq && <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true"><div className="w-full max-w-md rounded-2xl border bg-background shadow-xl"><div className="flex items-center justify-between border-b p-4"><h2 className="font-semibold">Nica answer preview</h2><Button variant="ghost" size="icon" onClick={() => setPreviewFaq(null)}><X /></Button></div><div className="grid gap-4 p-4"><div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-sm text-primary-foreground">{previewFaq.question}</div><div className="max-w-[90%] rounded-2xl rounded-bl-sm border px-4 py-3 text-sm whitespace-pre-wrap">{previewFaq.approved_answer}</div></div><div className="border-t p-4 text-right"><Button onClick={() => setPreviewFaq(null)}>Close</Button></div></div></div>}
        </>
    );
}
