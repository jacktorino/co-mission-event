<?php

use App\Models\NicaCategory;
use App\Models\NicaFaq;
use App\Models\User;
use App\Services\Nica\NicaKnowledgeBaseService;

test('platform admins can manage faq knowledge and publish updates', function () {
    $admin = User::factory()->state(['is_platform_admin' => true])->create();
    $category = NicaCategory::query()->create(['category_name' => 'Certificates', 'status' => 'active']);

    $this->actingAs($admin)
        ->get(route('platform.nica.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('platform/nica-knowledge')
            ->where('stats.total', 0)
            ->where('stats.published', 0));

    $this->actingAs($admin)
        ->post(route('platform.nica.faqs.store'), [
            'question' => 'How do I verify a certificate?',
            'approved_answer' => 'Open the certificate verification page.',
            'alternative_questions' => "Where can I verify?\nIs verification available?",
            'keywords' => 'certificate, verify',
            'category_id' => $category->id,
            'related_module' => 'certificates',
            'status' => 'draft',
        ])
        ->assertRedirect();

    $faq = NicaFaq::query()->firstOrFail();
    expect($faq->alternative_questions)->toBe(['Where can I verify?', 'Is verification available?'])
        ->and($faq->keywords)->toBe(['certificate', 'verify']);

    $this->actingAs($admin)
        ->post(route('platform.nica.faqs.publish', $faq))
        ->assertRedirect();
    expect($faq->fresh()->status)->toBe('approved');

    $this->actingAs($admin)
        ->post(route('platform.nica.faqs.duplicate', $faq))
        ->assertRedirect();
    expect(NicaFaq::query()->count())->toBe(2)
        ->and(NicaFaq::query()->latest('id')->first()->status)->toBe('draft');
});

test('non-platform users cannot access nica knowledge management', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('platform.nica.index'))
        ->assertForbidden();
});

test('archived faqs are not returned by the knowledge base', function () {
    $admin = User::factory()->state(['is_platform_admin' => true])->create();
    $faq = NicaFaq::query()->create([
        'question' => 'Archived question',
        'approved_answer' => 'Archived answer',
        'status' => 'draft',
        'created_by' => $admin->id,
        'updated_by' => $admin->id,
    ]);

    $this->actingAs($admin)->post(route('platform.nica.faqs.archive', $faq));

    expect(app(NicaKnowledgeBaseService::class)->searchApprovedFaqs('Archived question'))->toBeEmpty();
});
