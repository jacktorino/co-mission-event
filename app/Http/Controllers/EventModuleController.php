<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\EventModuleItem;
use App\Services\EventModuleRegistry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class EventModuleController extends Controller
{
    public function index(Request $request, Event $event, EventModuleRegistry $registry): Response
    {
        $this->ensureEventIsManageable($request, $event);
        $enabledModules = $event->moduleSettings()
            ->where('enabled', true)
            ->pluck('module')
            ->all();

        return Inertia::render('events/modules/index', [
            'eventNavigation' => $this->eventManagementNavigation($request, $event),
            'event' => ['id' => $event->id, 'title' => $event->title],
            'modules' => collect($registry->all())
                ->map(fn (array $module, string $key): array => [
                    'key' => $key,
                    'label' => $module['label'],
                    'description' => $module['description'],
                    'enabled' => in_array($key, $enabledModules, true),
                    'url' => route('events.modules.show', ['event' => $event->id, 'module' => $key]),
                ])
                ->values()
                ->all(),
        ]);
    }

    public function updateModules(
        Request $request,
        Event $event,
        EventModuleRegistry $registry,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $moduleKeys = array_keys($registry->all());
        $validated = $request->validate([
            'modules' => ['present', 'array'],
            'modules.*' => ['string', 'distinct', Rule::in($moduleKeys)],
        ]);
        $enabledModules = $validated['modules'];

        DB::transaction(function () use ($event, $moduleKeys, $enabledModules): void {
            foreach ($moduleKeys as $module) {
                $event->moduleSettings()->updateOrCreate(
                    ['module' => $module],
                    ['enabled' => in_array($module, $enabledModules, true)],
                );
            }
        });

        return back()->with('success', 'Event modules updated.');
    }

    public function show(
        Request $request,
        Event $event,
        string $module,
        EventModuleRegistry $registry,
    ): Response {
        $this->ensureEventIsManageable($request, $event);
        $definition = $this->enabledModule($event, $module, $registry);
        $items = $event->moduleItems()
            ->where('module', $module)
            ->latest('id')
            ->limit(250)
            ->get();

        return Inertia::render('events/modules/show', [
            'eventNavigation' => $this->eventManagementNavigation($request, $event),
            'event' => ['id' => $event->id, 'title' => $event->title],
            'moduleKey' => $module,
            'module' => [
                'label' => $definition['label'],
                'description' => $definition['description'],
            ],
            'itemTypes' => collect($definition['itemTypes'])
                ->map(fn (array $type, string $key): array => [
                    'key' => $key,
                    'label' => $type['label'],
                    'fields' => $type['fields'],
                ])
                ->values()
                ->all(),
            'items' => $items->map(fn (EventModuleItem $item): array => [
                'id' => $item->id,
                'item_type' => $item->item_type,
                'title' => $item->title,
                'status' => $item->status,
                'data' => $item->data ?? [],
                'created_at' => $item->created_at->toIso8601String(),
            ])->all(),
        ]);
    }

    public function storeItem(
        Request $request,
        Event $event,
        string $module,
        EventModuleRegistry $registry,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $this->enabledModule($event, $module, $registry);
        $validated = $this->validatedItem($request, $module, $registry);

        $event->moduleItems()->create([
            ...$validated,
            'module' => $module,
            'data' => $validated['data'],
        ]);

        return back()->with('success', 'Module record added.');
    }

    public function updateItem(
        Request $request,
        Event $event,
        string $module,
        int $item,
        EventModuleRegistry $registry,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $this->enabledModule($event, $module, $registry);
        $record = $event->moduleItems()
            ->where('module', $module)
            ->findOrFail($item);

        $record->update($this->validatedItem($request, $module, $registry));

        return back()->with('success', 'Module record updated.');
    }

    public function destroyItem(
        Request $request,
        Event $event,
        string $module,
        int $item,
        EventModuleRegistry $registry,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        $this->enabledModule($event, $module, $registry);
        $event->moduleItems()
            ->where('module', $module)
            ->findOrFail($item)
            ->delete();

        return back()->with('success', 'Module record deleted.');
    }

    /** @return array{label: string, description: string, itemTypes: array<string, array{label: string, fields: array<int, array{key: string, label: string, type: string, options?: array<int, array{value: string, label: string}>}>}>} */
    private function enabledModule(Event $event, string $module, EventModuleRegistry $registry): array
    {
        $definition = $registry->get($module);
        abort_unless($definition !== null, 404);
        abort_unless(
            $event->moduleSettings()->where('module', $module)->where('enabled', true)->exists(),
            404,
        );

        return $definition;
    }

    /** @return array{item_type: string, title: string, status: string, data: array<string, string|null>} */
    private function validatedItem(
        Request $request,
        string $module,
        EventModuleRegistry $registry,
    ): array {
        $itemTypes = $registry->itemTypes($module);
        $itemType = $request->input('item_type');
        abort_unless(
            is_string($itemType) && isset($itemTypes[$itemType]),
            422,
            'Choose a valid record type.',
        );
        $fieldKeys = array_column($itemTypes[$itemType]['fields'], 'key');
        $rules = [
            'item_type' => ['required', Rule::in(array_keys($itemTypes))],
            'title' => ['required', 'string', 'max:255'],
            'status' => ['required', Rule::in(['planned', 'active', 'completed', 'cancelled'])],
            'data' => ['nullable', 'array:'.implode(',', $fieldKeys)],
        ];

        foreach ($itemTypes[$itemType]['fields'] as $field) {
            $fieldRules = ['nullable', 'string', 'max:2000'];

            if ($field['type'] === 'email') {
                $fieldRules[] = 'email';
            } elseif ($field['type'] === 'url') {
                $fieldRules[] = 'url';
            } elseif ($field['type'] === 'number') {
                $fieldRules[] = 'numeric';
            } elseif (in_array($field['type'], ['date', 'datetime-local'], true)) {
                $fieldRules[] = 'date';
            } elseif ($field['type'] === 'select') {
                $fieldRules[] = Rule::in(array_column($field['options'] ?? [], 'value'));
            }

            $rules["data.{$field['key']}"] = $fieldRules;
        }

        $validated = $request->validate($rules);

        return [
            'item_type' => $validated['item_type'],
            'title' => $validated['title'],
            'status' => $validated['status'],
            'data' => $validated['data'] ?? [],
        ];
    }

    private function ensureEventIsManageable(Request $request, Event $event): void
    {
        abort_unless(
            $request->user()?->isPlatformAdmin()
                || $request->user()?->organization_id === $event->organization_id,
            404,
        );
    }
}
