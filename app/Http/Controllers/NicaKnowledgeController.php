<?php

namespace App\Http\Controllers;

use App\Models\NicaCategory;
use App\Models\NicaFaq;
use App\Models\NicaUnansweredQuestion;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class NicaKnowledgeController extends Controller
{
    public function index(Request $request): Response
    {
        $faqQuery = NicaFaq::query()->with('category');

        if ($request->filled('search')) {
            $search = (string) $request->string('search');
            $faqQuery->where(function ($query) use ($search): void {
                $query->where('question', 'like', "%{$search}%")
                    ->orWhere('approved_answer', 'like', "%{$search}%")
                    ->orWhereJsonContains('keywords', $search);
            });
        }
        if ($request->filled('status')) {
            $faqQuery->where('status', $request->string('status'));
        }
        if ($request->filled('category_id')) {
            $faqQuery->where('category_id', $request->integer('category_id'));
        }
        if ($request->filled('module')) {
            $faqQuery->where('related_module', $request->string('module'));
        }

        return Inertia::render('platform/nica-knowledge', [
            'faqs' => $faqQuery->latest('updated_at')->paginate(15)->withQueryString()->through(
                fn (NicaFaq $faq): array => $this->faqPayload($faq),
            ),
            'categories' => NicaCategory::query()->orderBy('category_name')->get(['id', 'category_name', 'description', 'status']),
            'modules' => NicaFaq::query()->whereNotNull('related_module')->distinct()->orderBy('related_module')->pluck('related_module')->values(),
            'stats' => [
                'total' => NicaFaq::query()->count(),
                'published' => NicaFaq::query()->where('status', 'approved')->count(),
                'draft' => NicaFaq::query()->where('status', 'draft')->count(),
                'archived' => NicaFaq::query()->where('status', 'archived')->count(),
                'unanswered' => NicaUnansweredQuestion::query()->where('resolution_status', 'pending')->count(),
            ],
            'filters' => [
                'search' => $request->string('search')->toString(),
                'status' => $request->string('status')->toString(),
                'category_id' => $request->integer('category_id') ?: null,
                'module' => $request->string('module')->toString(),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validatedFaq($request);
        $data['created_by'] = $request->user()->id;
        $data['updated_by'] = $request->user()->id;
        NicaFaq::query()->create($data);

        return $this->success('FAQ created.');
    }

    public function update(Request $request, NicaFaq $faq): RedirectResponse
    {
        $data = $this->validatedFaq($request);
        $data['updated_by'] = $request->user()->id;
        $faq->update($data);

        return $this->success('FAQ updated.');
    }

    public function duplicate(Request $request, NicaFaq $faq): RedirectResponse
    {
        $copy = $faq->replicate(['created_at', 'updated_at']);
        $copy->forceFill([
            'question' => $faq->question.' (copy)',
            'status' => 'draft',
            'created_by' => $request->user()->id,
            'updated_by' => $request->user()->id,
        ]);
        $copy->save();

        return $this->success('FAQ duplicated as a draft.');
    }

    public function publish(Request $request, NicaFaq $faq): RedirectResponse
    {
        $faq->update(['status' => 'approved', 'updated_by' => $request->user()->id]);

        return $this->success('FAQ published for future Nica conversations.');
    }

    public function unpublish(Request $request, NicaFaq $faq): RedirectResponse
    {
        $faq->update(['status' => 'draft', 'updated_by' => $request->user()->id]);

        return $this->success('FAQ moved to draft.');
    }

    public function archive(Request $request, NicaFaq $faq): RedirectResponse
    {
        $faq->update(['status' => 'archived', 'updated_by' => $request->user()->id]);

        return $this->success('FAQ archived.');
    }

    public function destroy(NicaFaq $faq): RedirectResponse
    {
        $faq->delete();

        return $this->success('FAQ deleted.');
    }

    public function storeCategory(Request $request): RedirectResponse
    {
        $data = $request->validate(['category_name' => ['required', 'string', 'max:120'], 'description' => ['nullable', 'string', 'max:500']]);
        NicaCategory::query()->create([...$data, 'status' => 'active']);

        return $this->success('Category created.');
    }

    public function updateCategory(Request $request, NicaCategory $category): RedirectResponse
    {
        $data = $request->validate(['category_name' => ['required', 'string', 'max:120'], 'description' => ['nullable', 'string', 'max:500']]);
        $category->update($data);

        return $this->success('Category updated.');
    }

    public function destroyCategory(NicaCategory $category): RedirectResponse
    {
        $category->delete();

        return $this->success('Category removed. FAQs were preserved.');
    }

    /** @return array<string, mixed> */
    private function validatedFaq(Request $request): array
    {
        $data = $request->validate([
            'question' => ['required', 'string', 'max:500'],
            'approved_answer' => ['required', 'string', 'max:20000'],
            'alternative_questions' => ['nullable'],
            'keywords' => ['nullable'],
            'category_id' => ['nullable', 'integer', 'exists:nica_categories,id'],
            'related_module' => ['nullable', 'string', 'max:100'],
            'status' => ['required', 'in:draft,approved,archived'],
        ]);
        $data['alternative_questions'] = $this->listValue($data['alternative_questions'] ?? null);
        $data['keywords'] = $this->listValue($data['keywords'] ?? null);

        return $data;
    }

    /** @return array<int, string>|null */
    private function listValue(mixed $value): ?array
    {
        if (is_string($value)) {
            $value = preg_split('/\R|,/', $value) ?: [];
        }
        if (! is_array($value)) {
            return null;
        }
        $items = array_values(array_filter(array_map(static fn (mixed $item): string => trim((string) $item), $value)));

        return $items === [] ? null : $items;
    }

    /** @return array<string, mixed> */
    private function faqPayload(NicaFaq $faq): array
    {
        return [
            'id' => $faq->id,
            'question' => $faq->question,
            'approved_answer' => $faq->approved_answer,
            'alternative_questions' => $faq->alternative_questions ?? [],
            'keywords' => $faq->keywords ?? [],
            'category_id' => $faq->category_id,
            'category_name' => $faq->category?->category_name,
            'related_module' => $faq->related_module,
            'status' => $faq->status,
            'deleted_at' => $faq->deleted_at?->toIso8601String(),
            'updated_at' => $faq->updated_at?->toIso8601String(),
        ];
    }

    private function success(string $message): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => $message]);

        return back();
    }
}
