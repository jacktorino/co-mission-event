<?php

namespace App\Services\Nica;

use App\Models\Event;
use App\Models\NicaConversation;
use App\Models\NicaFaq;
use App\Models\NicaFeedback;
use App\Models\NicaMessage;
use App\Models\NicaUnansweredQuestion;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Validator;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

class NicaKnowledgeBaseService
{
    /**
     * @return Collection<int, NicaFaq>
     */
    public function searchApprovedFaqs(string $query, ?string $relatedModule = null, int $limit = 5): Collection
    {
        $query = trim($query);

        if ($query === '') {
            return new Collection;
        }

        $search = '%'.addcslashes($query, '%_').'%';

        return NicaFaq::query()
            ->where('status', 'approved')
            ->when($relatedModule !== null, fn (Builder $builder): Builder => $builder->where('related_module', $relatedModule))
            ->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('question', 'like', $search)
                    ->orWhere('approved_answer', 'like', $search)
                    ->orWhere('alternative_questions', 'like', $search)
                    ->orWhere('keywords', 'like', $search);
            })
            ->latest('updated_at')
            ->limit(max(1, min($limit, 20)))
            ->get();
    }

    /**
     * @param  array<string, mixed>|null  $context
     */
    public function createConversation(
        User $user,
        ?Organization $organization = null,
        ?Event $event = null,
        ?string $title = null,
        ?array $context = null,
    ): NicaConversation {
        $this->assertContextOwnership($user, $organization, $event);

        $validated = Validator::make([
            'conversation_title' => $title,
            'context' => $context,
        ], [
            'conversation_title' => ['nullable', 'string', 'max:255'],
            'context' => ['nullable', 'array'],
        ])->validate();

        return NicaConversation::query()->create([
            'user_id' => $user->id,
            'organization_id' => $organization?->id,
            'event_id' => $event?->id,
            'conversation_title' => $validated['conversation_title'] ?? null,
            'context' => $validated['context'] ?? null,
            'status' => 'active',
        ]);
    }

    /**
     * @param  array<string, mixed>|null  $metadata
     */
    public function addMessage(
        NicaConversation $conversation,
        User $user,
        string $senderType,
        string $content,
        ?string $responseSource = null,
        ?array $metadata = null,
    ): NicaMessage {
        $this->assertConversationOwnership($conversation, $user);

        $validated = Validator::make([
            'sender_type' => $senderType,
            'message_content' => $content,
            'response_source' => $responseSource,
            'metadata' => $metadata,
        ], [
            'sender_type' => ['required', 'in:user,assistant,system,tool'],
            'message_content' => ['required', 'string', 'max:100000'],
            'response_source' => ['nullable', 'string', 'max:50'],
            'metadata' => ['nullable', 'array'],
        ])->validate();

        return $conversation->messages()->create($validated);
    }

    public function recordUnansweredQuestion(
        User $user,
        string $question,
        ?string $currentModule = null,
        ?Organization $organization = null,
        ?Event $event = null,
    ): NicaUnansweredQuestion {
        $this->assertContextOwnership($user, $organization, $event);

        $validated = Validator::make([
            'question' => $question,
            'current_module' => $currentModule,
        ], [
            'question' => ['required', 'string', 'min:3', 'max:10000'],
            'current_module' => ['nullable', 'string', 'max:100'],
        ])->validate();

        return NicaUnansweredQuestion::query()->create([
            'user_id' => $user->id,
            'organization_id' => $organization?->id,
            'event_id' => $event?->id,
            'question' => $validated['question'],
            'current_module' => $validated['current_module'] ?? null,
            'resolution_status' => 'open',
        ]);
    }

    public function recordFeedback(
        NicaMessage $message,
        User $user,
        string $feedbackType,
        ?string $comment = null,
    ): NicaFeedback {
        $this->assertConversationOwnership($message->conversation, $user);

        $validated = Validator::make([
            'feedback_type' => $feedbackType,
            'feedback_comment' => $comment,
        ], [
            'feedback_type' => ['required', 'in:helpful,not_helpful'],
            'feedback_comment' => ['nullable', 'string', 'max:2000'],
        ])->validate();

        return NicaFeedback::query()->updateOrCreate(
            [
                'message_id' => $message->id,
                'user_id' => $user->id,
            ],
            $validated,
        );
    }

    private function assertContextOwnership(
        User $user,
        ?Organization $organization,
        ?Event $event,
    ): void {
        if ($user->isPlatformAdmin()) {
            return;
        }

        if ($organization !== null && $organization->id !== $user->organization_id) {
            throw new AccessDeniedHttpException;
        }

        if ($event !== null) {
            $hasAccess = $event->organizer_id === $user->id
                || ($event->organization_id !== null && $event->organization_id === $user->organization_id)
                || $event->users()->whereKey($user->id)->exists();

            if (! $hasAccess) {
                throw new AccessDeniedHttpException;
            }
        }
    }

    private function assertConversationOwnership(NicaConversation $conversation, User $user): void
    {
        if ($conversation->user_id !== $user->id && ! $user->isPlatformAdmin()) {
            throw new AccessDeniedHttpException;
        }
    }
}
