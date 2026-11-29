<?php

namespace App\Console\Commands;

use App\Models\Event;
use App\Services\AttendeeNotificationService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

#[Description('Send reminders for events starting within 24 hours')]
#[Signature('events:send-reminders')]
class SendEventReminders extends Command
{
    public function handle(AttendeeNotificationService $notifications): int
    {
        $now = now();
        $reminderCount = 0;

        Event::query()
            ->where('status', 'published')
            ->whereNull('reminder_sent_at')
            ->whereBetween('starts_at', [$now, $now->copy()->addDay()])
            ->orderBy('starts_at')
            ->chunkById(50, function (Collection $events) use (
                $notifications,
                &$reminderCount,
            ): void {
                foreach ($events as $event) {
                    $reminderCount += DB::transaction(function () use (
                        $event,
                        $notifications,
                    ): int {
                        $lockedEvent = Event::query()
                            ->lockForUpdate()
                            ->findOrFail($event->id);
                        $now = now();

                        if (
                            $lockedEvent->status !== 'published'
                            || $lockedEvent->reminder_sent_at !== null
                            || $lockedEvent->starts_at->lt($now)
                            || $lockedEvent->starts_at->gt($now->copy()->addDay())
                        ) {
                            return 0;
                        }

                        $sentCount = $notifications->sendToEvent(
                            $lockedEvent,
                            'event_reminder',
                            [],
                            null,
                            ['confirmed'],
                        );
                        $lockedEvent->forceFill(['reminder_sent_at' => $now])->save();

                        return $sentCount;
                    });
                }
            });

        $this->info("Sent {$reminderCount} event reminder email(s).");

        return self::SUCCESS;
    }
}
