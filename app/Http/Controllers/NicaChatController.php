<?php

namespace App\Http\Controllers;

use App\Models\NicaConversation;
use App\Models\NicaMessage;
use App\Models\User;
use App\Services\Nica\NicaKnowledgeBaseService;
use App\Services\Nica\OllamaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class NicaChatController extends Controller
{
    public function current(Request $request): JsonResponse
    {
        $user = $this->authenticatedUser($request);
        $conversation = NicaConversation::query()
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->with(['messages' => fn ($query) => $query->oldest()])
            ->latest('updated_at')
            ->first();

        return response()->json([
            'conversation' => $conversation === null ? null : $this->conversationPayload($conversation),
        ]);
    }

    public function store(Request $request, NicaKnowledgeBaseService $knowledgeBase): JsonResponse
    {
        $user = $this->authenticatedUser($request);
        $data = $request->validate([
            'conversation_title' => ['nullable', 'string', 'max:255'],
            'context' => ['nullable', 'array'],
        ]);

        $conversation = $knowledgeBase->createConversation(
            $user,
            title: $data['conversation_title'] ?? null,
            context: $data['context'] ?? null,
        );

        return response()->json([
            'conversation' => $this->conversationPayload($conversation),
        ], 201);
    }

    public function destroy(Request $request, NicaConversation $conversation): JsonResponse
    {
        $this->assertConversationOwner($request, $conversation);
        $conversation->delete();

        return response()->json(['message' => 'Conversation cleared.']);
    }

    public function send(
        Request $request,
        NicaConversation $conversation,
        NicaKnowledgeBaseService $knowledgeBase,
        OllamaService $ollama,
    ): StreamedResponse {
        $user = $this->assertConversationOwner($request, $conversation);
        $data = $request->validate([
            'message' => ['required', 'string', 'max:10000'],
        ]);
        $knowledgeBase->addMessage($conversation, $user, 'user', $data['message']);
        $faqs = $knowledgeBase->searchApprovedFaqs($data['message'], limit: 3);

        return response()->stream(function () use ($conversation, $data, $faqs, $knowledgeBase, $ollama, $user): void {
            $chunks = [];

            try {
                if ($faqs->isNotEmpty()) {
                    $chunks[] = (string) $faqs->first()->approved_answer;
                    $this->emitStreamChunk('chunk', $chunks[0]);
                } else {
                    foreach ($ollama->stream(
                        $data['message'],
                        $this->systemPrompt(),
                    ) as $chunk) {
                        $chunks[] = $chunk;
                        $this->emitStreamChunk('chunk', $chunk);
                    }
                }

                $assistant = $knowledgeBase->addMessage(
                    $conversation,
                    $user,
                    'assistant',
                    implode('', $chunks),
                    $faqs->isNotEmpty() ? 'faq' : 'ollama',
                );
                $this->emitStreamChunk('done', '', $this->messagePayload($assistant));
            } catch (Throwable $exception) {
                $knowledgeBase->recordUnansweredQuestion($user, $data['message']);
                report($exception);
                $this->emitStreamChunk(
                    'error',
                    'I’m temporarily unavailable. Please try again shortly, or check the approved help content for this module.',
                );
            }
        }, 200, [
            'Cache-Control' => 'no-cache, no-store',
            'Content-Type' => 'application/x-ndjson',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    public function status(Request $request, OllamaService $ollama): JsonResponse
    {
        $this->authenticatedUser($request);
        $health = $ollama->health();
        $available = $health['available'] && $health['model_available'];

        return response()->json([
            'available' => $available,
            'message' => $available ? 'Nica is online.' : 'Nica is temporarily unavailable.',
        ]);
    }

    private function authenticatedUser(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }

    private function assertConversationOwner(Request $request, NicaConversation $conversation): User
    {
        $user = $this->authenticatedUser($request);
        abort_unless($conversation->user_id === $user->id || $user->isPlatformAdmin(), 403);

        return $user;
    }

    /** @return array{id: int, title: string|null, status: string, messages: array<int, array<string, mixed>>} */
    private function conversationPayload(NicaConversation $conversation): array
    {
        return [
            'id' => $conversation->id,
            'title' => $conversation->conversation_title,
            'status' => $conversation->status,
            'messages' => $conversation->messages
                ->map(fn (NicaMessage $message): array => $this->messagePayload($message))
                ->values()
                ->all(),
        ];
    }

    /** @return array{id: int, role: string, content: string, source: string|null, created_at: string|null} */
    private function messagePayload(NicaMessage $message): array
    {
        return [
            'id' => $message->id,
            'role' => $message->sender_type,
            'content' => $message->message_content,
            'source' => $message->response_source,
            'created_at' => $message->created_at?->toIso8601String(),
        ];
    }

    private function systemPrompt(): string
    {
        return 'You are Nica, a concise and helpful assistant for this Event Management System. Use only information supported by the supplied context or the user message. If you are unsure, say so clearly and do not invent system data.';
    }

    /** @param array<string, mixed> $data */
    private function emitStreamChunk(string $type, string $content, array $data = []): void
    {
        echo json_encode(['type' => $type, 'content' => $content, ...$data], JSON_THROW_ON_ERROR)."\n";

        if (ob_get_level() > 0) {
            ob_flush();
        }

        flush();
    }
}
