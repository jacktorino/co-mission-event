<?php

use App\Models\NicaCategory;
use App\Models\NicaFaq;
use App\Models\NicaMessage;
use App\Models\User;
use App\Services\Nica\NicaKnowledgeBaseService;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

test('approved faq search uses questions, alternative phrases, and keywords', function () {
    $category = NicaCategory::query()->create([
        'category_name' => 'Schedule',
        'status' => 'active',
    ]);

    NicaFaq::query()->create([
        'category_id' => $category->id,
        'question' => 'How do I add an activity?',
        'approved_answer' => 'Open Schedule Builder and choose Add Activity.',
        'alternative_questions' => ['How can I plan a session?'],
        'keywords' => ['schedule', 'activity'],
        'related_module' => 'schedule',
        'status' => 'approved',
    ]);

    NicaFaq::query()->create([
        'question' => 'Draft answer',
        'approved_answer' => 'This must not be returned.',
        'status' => 'draft',
    ]);

    $results = app(NicaKnowledgeBaseService::class)->searchApprovedFaqs('session', 'schedule');

    expect($results)->toHaveCount(1)
        ->and($results->first()->question)->toBe('How do I add an activity?');
});

test('conversation messages and unanswered questions are owned by the authenticated user', function () {
    $owner = User::factory()->create();
    $otherUser = User::factory()->create();
    $service = app(NicaKnowledgeBaseService::class);
    $conversation = $service->createConversation($owner, title: 'Event planning');
    $message = $service->addMessage($conversation, $owner, 'user', 'How do I add a speaker?');

    expect($conversation->user_id)->toBe($owner->id)
        ->and($message)->toBeInstanceOf(NicaMessage::class)
        ->and($service->recordUnansweredQuestion($owner, 'How do I configure this?')->user_id)
        ->toBe($owner->id);

    expect(fn () => $service->addMessage($conversation, $otherUser, 'user', 'Private message'))
        ->toThrow(AccessDeniedHttpException::class);
});

test('message feedback is validated and can be updated once per user', function () {
    $user = User::factory()->create();
    $service = app(NicaKnowledgeBaseService::class);
    $conversation = $service->createConversation($user);
    $message = $service->addMessage($conversation, $user, 'assistant', 'Approved answer.', 'faq');

    $first = $service->recordFeedback($message, $user, 'helpful');
    $second = $service->recordFeedback($message, $user, 'not_helpful', 'Needs more detail.');

    expect($first->id)->toBe($second->id)
        ->and($second->feedback_type)->toBe('not_helpful');
});

test('invalid nica content is rejected by service validation', function () {
    $user = User::factory()->create();
    $service = app(NicaKnowledgeBaseService::class);
    $conversation = $service->createConversation($user);

    expect(fn () => $service->addMessage($conversation, $user, 'unknown', 'Message'))
        ->toThrow(ValidationException::class);

    expect(fn () => $service->recordUnansweredQuestion($user, 'x'))
        ->toThrow(ValidationException::class);
});
