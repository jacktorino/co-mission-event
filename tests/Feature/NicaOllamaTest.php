<?php

use App\Models\User;
use App\Services\Nica\OllamaService;
use Illuminate\Support\Facades\Http;

test('ollama health reports the configured model status', function () {
    config()->set('services.ollama.model', 'qwen2.5:3b');

    Http::fake([
        'http://127.0.0.1:11434/api/tags' => Http::response([
            'models' => [['name' => 'qwen2.5:3b']],
        ]),
    ]);

    expect(app(OllamaService::class)->health())->toMatchArray([
        'available' => true,
        'model' => 'qwen2.5:3b',
        'model_available' => true,
    ]);
});

test('ollama health fails gracefully when the service cannot be reached', function () {
    Http::fake([
        'http://127.0.0.1:11434/api/tags' => fn () => throw new RuntimeException('connection refused'),
    ]);

    expect(app(OllamaService::class)->health())
        ->available->toBeFalse()
        ->model_available->toBeFalse();
});

test('ollama generates a response through the local service', function () {
    Http::fake([
        'http://127.0.0.1:11434/api/generate' => Http::response([
            'response' => 'Use the schedule builder to organize your activities.',
            'done' => true,
        ]),
    ]);

    expect(app(OllamaService::class)->generate('How do I plan an event?'))
        ->toBe('Use the schedule builder to organize your activities.');

    Http::assertSent(fn ($request): bool => $request->url() === 'http://127.0.0.1:11434/api/generate'
        && $request['model'] === 'qwen2.5:3b'
        && $request['stream'] === false,
    );
});

test('ollama streams response chunks from the local service', function () {
    Http::fake([
        'http://127.0.0.1:11434/api/generate' => Http::response(
            "{\"response\":\"First \"}\n{\"response\":\"chunk\",\"done\":true}\n",
        ),
    ]);

    expect(iterator_to_array(app(OllamaService::class)->stream('Hello')))
        ->toBe(['First ', 'chunk']);

    Http::assertSent(fn ($request): bool => $request['stream'] === true);
});

test('ollama reports invalid model errors without falling back to another provider', function () {
    Http::fake([
        'http://127.0.0.1:11434/api/generate' => Http::response([
            'error' => 'model not found',
        ], 404),
    ]);

    expect(fn () => app(OllamaService::class)->generate('Hello'))
        ->toThrow(RuntimeException::class, 'model not found');
});

test('platform administrators can check ollama status', function () {
    $admin = User::factory()->create(['is_platform_admin' => true]);

    Http::fake([
        'http://127.0.0.1:11434/api/tags' => Http::response(['models' => []]),
    ]);

    $this->actingAs($admin)
        ->get(route('admin.nica.status'))
        ->assertOk()
        ->assertJsonPath('available', true)
        ->assertJsonPath('model_available', false);
});

test('ordinary users cannot check ollama service details', function () {
    $user = User::factory()->create(['is_platform_admin' => false]);

    $this->actingAs($user)
        ->get(route('admin.nica.status'))
        ->assertForbidden();
});
