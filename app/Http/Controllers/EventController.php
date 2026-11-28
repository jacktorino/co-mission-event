<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreEventRequest;
use App\Models\Event;
use App\Models\EventType;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;

class EventController extends Controller
{
    public function store(StoreEventRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $isCustom = empty($data['event_type_id']);

        if ($isCustom) {
            $eventType = EventType::where(
                'category_id',
                $data['category_id']
            )
                ->where('template', 'general')
                ->first();

            abort_unless(
                $eventType !== null,
                422,
                'This category has no general event type. Run the seeder.'
            );

            $data['event_type_id'] = $eventType->id;
            $data['custom_type'] = trim($data['custom_type']);
        } else {
            $data['custom_type'] = null;
        }

        unset($data['category_id']);

        $data['organizer_id'] = $request->user()->id;
        $data['organization_id'] = $request->user()->organization_id;
        $data['slug'] = Str::slug($data['title']).'-'.Str::lower(Str::random(6));
        $data['status'] = 'draft';

        $event = Event::create($data);

        return back()->with([
            'success' => 'Event created successfully.',
            'createdEventId' => $event->id,
        ]);
    }
}
