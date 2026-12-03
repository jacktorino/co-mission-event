<?php

use App\Models\NicaCategory;
use App\Models\NicaFaq;
use App\Models\User;
use Illuminate\Support\Facades\Http;

test('authenticated users can load nica status and create a conversation', function () {
    Http::fake([
        'http://127.0.0.1:11434/api/tags' => Http::response([
            'models' => [['name' => 'qwen2.5:3b']],
        ]),
    ]);

    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('nica.status'))
        ->assertOk()
        ->assertJsonPath('available', true);

    $this->actingAs($user)
        ->postJson(route('nica.conversations.store'), ['conversation_title' => 'Planning'])
        ->assertCreated()
        ->assertJsonPath('conversation.title', 'Planning');
});

test('nica streams an approved faq answer without requiring ollama', function () {
    $category = NicaCategory::query()->create([
        'category_name' => 'Schedule',
        'status' => 'active',
    ]);
    NicaFaq::query()->create([
        'category_id' => $category->id,
        'question' => 'How do I add an activity?',
        'approved_answer' => 'Choose Add Activity in Schedule Builder.',
        'keywords' => ['activity'],
        'status' => 'approved',
    ]);
    $user = User::factory()->create();

    $conversation = $this->actingAs($user)
        ->postJson(route('nica.conversations.store'))
        ->json('conversation.id');

    $response = $this->actingAs($user)->post(
        route('nica.conversations.messages.store', $conversation),
        ['message' => 'How do I add an activity?'],
        ['Accept' => 'application/x-ndjson'],
    );

    $content = (string) $response->streamedContent();

    expect(str_contains($content, 'Choose Add Activity in Schedule Builder.'))->toBeTrue()
        ->and(str_contains($content, '"type":"done"'))->toBeTrue();
});

test('nica rejects access to another users conversation', function () {
    $owner = User::factory()->create();
    $otherUser = User::factory()->create();

    $conversation = $this->actingAs($owner)
        ->postJson(route('nica.conversations.store'))
        ->json('conversation.id');

    $this->actingAs($otherUser)
        ->deleteJson(route('nica.conversations.destroy', $conversation))
        ->assertForbidden();
});

test('nica streams an ollama response when no approved faq matches', function () {
    Http::fake([
        'http://127.0.0.1:11434/api/generate' => Http::response(
            "{\"response\":\"Hello\",\"done\":false}\n{\"response\":\" there\",\"done\":true}\n",
            200,
            ['Content-Type' => 'application/x-ndjson'],
        ),
    ]);
    $user = User::factory()->create();

    $conversation = $this->actingAs($user)
        ->postJson(route('nica.conversations.store'))
        ->json('conversation.id');

    $response = $this->actingAs($user)->post(
        route('nica.conversations.messages.store', $conversation),
        ['message' => 'Give me a brief planning tip.'],
        ['Accept' => 'application/x-ndjson'],
    );

    $content = (string) $response->streamedContent();

    expect(str_contains($content, 'Hello'))->toBeTrue()
        ->and(str_contains($content, ' there'))->toBeTrue()
        ->and(str_contains($content, '"type":"done"'))->toBeTrue();
});
