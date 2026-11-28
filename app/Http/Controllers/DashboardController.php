<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\EventCategory;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Organizer Home page.
     * Displays the event category selection screen.
     */
    public function index(): Response
    {
        return Inertia::render('dashboard', [
            'templates' => config('event_templates'),
            'categories' => EventCategory::where('is_active', true)
                ->orderBy('sort_order')
                ->with([
                    'types' => fn ($q) => $q
                        ->where('template', '!=', 'general')
                        ->orderBy('id')
                        ->select('id', 'category_id', 'name', 'slug', 'template'),
                ])
                ->get([
                    'id',
                    'name',
                    'slug',
                    'icon',
                    'color',
                    'image',
                ])
                ->map(function ($category): array {
                    return [
                        'id' => $category->id,
                        'name' => $category->name,
                        'slug' => $category->slug,
                        'color' => $category->color,
                        'image' => $category->image,
                        'types' => $category->types->map(function ($type): array {
                            return [
                                'id' => $type->id,
                                'category_id' => $type->category_id,
                                'name' => $type->name,
                                'slug' => $type->slug,
                                'template' => $type->template,
                            ];
                        })->all(),
                    ];
                })->all(),
        ]);
    }

    /**
     * My Events page.
     * Displays events created by the logged-in organizer.
     */
    public function myEvents(): Response
    {
        return Inertia::render('my-events', [
            'events' => Event::with(['type.category'])
                ->where('organization_id', auth()->user()->organization_id)
                ->latest()
                ->paginate(10),
        ]);
    }
}
