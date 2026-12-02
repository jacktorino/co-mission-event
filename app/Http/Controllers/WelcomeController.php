<?php

namespace App\Http\Controllers;

use App\Models\Event;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class WelcomeController extends Controller
{
    public function __invoke(): Response
    {
        $events = Event::query()
            ->with(['type.category', 'organization'])
            ->where('status', 'published')
            ->where('visibility', 'public')
            ->where(function ($query): void {
                $query->whereNull('ends_at')
                    ->orWhere('ends_at', '>=', now());
            })
            ->orderBy('starts_at')
            ->limit(6)
            ->get()
            ->map(function (Event $event): array {
                $bannerUrl = $event->banner_path !== null
                    && Storage::disk('public')->exists($event->banner_path)
                    ? Storage::disk('public')->url($event->banner_path)
                    : $event->type?->category?->image;

                return [
                    'slug' => $event->slug,
                    'title' => $event->title,
                    'description' => $event->description,
                    'organization_name' => $event->organization?->name,
                    'event_type' => $event->custom_type ?? $event->type?->name,
                    'category' => $event->type?->category?->name,
                    'starts_at' => $event->starts_at->toIso8601String(),
                    'venue' => $event->venue,
                    'banner_url' => $bannerUrl,
                    'public_url' => route('events.show', ['event' => $event->slug]),
                ];
            })
            ->all();

        return Inertia::render('welcome', [
            'publishedEvents' => $events,
        ]);
    }
}
