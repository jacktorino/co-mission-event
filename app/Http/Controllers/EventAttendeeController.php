<?php

namespace App\Http\Controllers;

use App\Models\AttendeeCommunication;
use App\Models\Checkin;
use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use App\Services\EventAttendeeImportService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EventAttendeeController extends Controller
{
    private const STATUSES = [
        'pending',
        'confirmed',
        'waitlisted',
        'cancelled',
        'rejected',
    ];

    public function index(Request $request, Event $event): Response
    {
        $this->ensureEventIsManageable($request, $event);
        $filters = $this->filters($request);
        $attendees = $this->attendeesQuery($event, $filters)
            ->orderByDesc('registered_at')
            ->orderByDesc('id')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (Registration $registration): array => [
                'id' => $registration->id,
                'name' => $registration->name,
                'email' => $registration->email,
                'status' => $registration->status,
                'registered_at' => $registration->registered_at?->toIso8601String(),
                'checked_in_at' => $registration->checked_in_at?->toIso8601String(),
            ]);

        return Inertia::render('events/attendees/index', [
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
            ],
            'attendees' => $attendees,
            'statusCounts' => $event->registrations()
                ->selectRaw('status, count(*) as aggregate')
                ->groupBy('status')
                ->pluck('aggregate', 'status'),
            'attendanceCounts' => [
                'attended' => $event->registrations()->whereNotNull('checked_in_at')->count(),
                'not_attended' => $event->registrations()->whereNull('checked_in_at')->count(),
            ],
            'filters' => $filters,
        ]);
    }

    public function show(Request $request, Event $event, Registration $registration): Response
    {
        $this->ensureEventIsManageable($request, $event);
        abort_unless($registration->event_id === $event->id, 404);

        $communications = $registration->communications()
            ->with('sentBy:id,name')
            ->orderByDesc('sent_at')
            ->limit(50)
            ->get()
            ->map(fn (AttendeeCommunication $communication): array => [
                'id' => $communication->id,
                'kind' => $communication->kind,
                'recipient_email' => $communication->recipient_email,
                'subject' => $communication->subject,
                'body' => $communication->body,
                'sent_at' => $communication->sent_at->toIso8601String(),
                'sent_by' => $communication->sentBy->name ?? 'System',
            ]);

        return Inertia::render('events/attendees/show', [
            'event' => [
                'id' => $event->id,
                'title' => $event->title,
            ],
            'attendee' => [
                'id' => $registration->id,
                'name' => $registration->name,
                'email' => $registration->email,
                'status' => $registration->status,
                'registered_at' => $registration->registered_at?->toIso8601String(),
                'checked_in_at' => $registration->checked_in_at?->toIso8601String(),
                'answers' => $this->formatAnswers($registration),
                'history' => $registration->history ?? [],
            ],
            'communications' => $communications,
        ]);
    }

    public function checkIn(
        Request $request,
        Event $event,
        Registration $registration,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        abort_unless($registration->event_id === $event->id, 404);

        $actor = $request->user();
        abort_unless($actor instanceof User, 403);

        DB::transaction(function () use ($event, $registration, $actor): void {
            $lockedRegistration = $event->registrations()
                ->lockForUpdate()
                ->findOrFail($registration->id);

            if ($lockedRegistration->status !== 'confirmed') {
                throw ValidationException::withMessages([
                    'attendee' => 'Only confirmed attendees can be marked as attended.',
                ]);
            }

            if (
                $event->ticketTypes()->where('is_active', true)->where('price_cents', '>', 0)->exists()
                && ! $lockedRegistration->ticketOrders()->where('status', 'paid')->exists()
            ) {
                throw ValidationException::withMessages([
                    'attendee' => 'A verified ticket order is required before checking in.',
                ]);
            }

            if ($lockedRegistration->checked_in_at !== null) {
                return;
            }

            $checkedInAt = now();
            $lockedRegistration->forceFill(['checked_in_at' => $checkedInAt])->save();
            $checkin = $lockedRegistration->checkin()->first();

            if ($checkin instanceof Checkin) {
                $checkin->update([
                    'scanned_by' => $actor->id,
                    'scanned_at' => $checkedInAt,
                ]);

                return;
            }

            $lockedRegistration->checkin()->create([
                'scanned_by' => $actor->id,
                'scanned_at' => $checkedInAt,
            ]);
        });

        return back()->with('success', 'Attendee marked as attended.');
    }

    public function undoCheckIn(
        Request $request,
        Event $event,
        Registration $registration,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        abort_unless($registration->event_id === $event->id, 404);

        DB::transaction(function () use ($event, $registration): void {
            $lockedRegistration = $event->registrations()
                ->lockForUpdate()
                ->findOrFail($registration->id);

            $lockedRegistration->checkin()->delete();
            $lockedRegistration->forceFill(['checked_in_at' => null])->save();
        });

        return back()->with('success', 'Attendance status cleared.');
    }

    public function import(
        Request $request,
        Event $event,
        EventAttendeeImportService $importer,
    ): RedirectResponse {
        $this->ensureEventIsManageable($request, $event);
        if ($event->ticketTypes()->where('is_active', true)->where('price_cents', '>', 0)->exists()) {
            throw ValidationException::withMessages([
                'file' => 'Attendee CSV import is unavailable for events with paid tickets. Register attendees through ticket checkout.',
            ]);
        }

        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'extensions:csv', 'max:5120'],
        ]);

        $file = $request->file('file');

        if (! $file instanceof UploadedFile) {
            throw ValidationException::withMessages([
                'file' => 'Choose a CSV file to import.',
            ]);
        }

        $actor = $request->user();
        abort_unless($actor instanceof User, 403);

        $result = $importer->import($event, $this->parseCsv($file), $actor);

        return back()->with(
            'success',
            "Imported {$result['imported']} attendees ({$result['waitlisted']} waitlisted); {$result['skipped']} duplicates skipped. No emails were sent.",
        );
    }

    public function export(Request $request, Event $event): StreamedResponse
    {
        $this->ensureEventIsManageable($request, $event);
        $filters = $this->filters($request);
        $query = $this->attendeesQuery($event, $filters);

        return response()->streamDownload(function () use ($query): void {
            $output = fopen('php://output', 'wb');

            if (! is_resource($output)) {
                throw new RuntimeException('Unable to open the attendee export stream.');
            }

            try {
                if (fwrite($output, "\xEF\xBB\xBF") === false) {
                    throw new RuntimeException('Unable to write the attendee export header.');
                }

                $this->writeCsvRow($output, [
                    'Name',
                    'Email',
                    'Registration status',
                    'Registered at',
                    'Attendance status',
                    'Checked in at',
                    'Custom answers',
                ]);

                foreach ($query->lazyById(500) as $registration) {
                    $answers = json_encode($registration->answers ?? [], JSON_THROW_ON_ERROR);

                    $this->writeCsvRow($output, [
                        $registration->name,
                        $registration->email,
                        $registration->status,
                        $registration->registered_at?->toIso8601String() ?? '',
                        $registration->checked_in_at === null ? 'Not attended' : 'Attended',
                        $registration->checked_in_at?->toIso8601String() ?? '',
                        $answers,
                    ]);
                }
            } finally {
                fclose($output);
            }
        }, "attendees-{$event->slug}.csv", [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * @return array{search: string, status: string, attendance: string}
     */
    private function filters(Request $request): array
    {
        $requestedStatus = $request->query('status');
        $status = is_string($requestedStatus)
            && in_array($requestedStatus, self::STATUSES, true)
                ? $requestedStatus
                : 'all';
        $requestedAttendance = $request->query('attendance');
        $attendance = is_string($requestedAttendance)
            && in_array($requestedAttendance, ['attended', 'not_attended'], true)
                ? $requestedAttendance
                : 'all';
        $requestedSearch = $request->query('search');
        $search = is_string($requestedSearch)
            ? mb_substr(trim($requestedSearch), 0, 100)
            : '';

        return [
            'search' => $search,
            'status' => $status,
            'attendance' => $attendance,
        ];
    }

    /**
     * @param  array{search: string, status: string, attendance: string}  $filters
     * @return Builder<Registration>
     */
    private function attendeesQuery(Event $event, array $filters): Builder
    {
        $query = Registration::query()->where('event_id', $event->id);

        if ($filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }

        if ($filters['attendance'] === 'attended') {
            $query->whereNotNull('checked_in_at');
        } elseif ($filters['attendance'] === 'not_attended') {
            $query->whereNull('checked_in_at');
        }

        if ($filters['search'] !== '') {
            $search = $filters['search'];

            $query->where(function (Builder $searchQuery) use ($search): void {
                $searchQuery
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        return $query;
    }

    /**
     * @return array<int, array{question: string, answer: string}>
     */
    private function formatAnswers(Registration $registration): array
    {
        return collect($registration->answers ?? [])
            ->map(function (mixed $answer): array {
                $value = is_array($answer)
                    ? ($answer['value'] ?? '')
                    : $answer;
                $label = is_array($answer)
                    ? ($answer['question'] ?? 'Registration question')
                    : 'Registration question';

                return [
                    'question' => is_string($label) ? $label : 'Registration question',
                    'answer' => is_bool($value) ? ($value ? 'Yes' : 'No') : (is_scalar($value) ? (string) $value : ''),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * @return array<int, array{name: string, email: string}>
     */
    private function parseCsv(UploadedFile $file): array
    {
        $path = $file->getRealPath();

        if (! is_string($path)) {
            throw ValidationException::withMessages([
                'file' => 'The uploaded CSV file could not be read.',
            ]);
        }

        $stream = fopen($path, 'rb');

        if (! is_resource($stream)) {
            throw ValidationException::withMessages([
                'file' => 'The uploaded CSV file could not be read.',
            ]);
        }

        try {
            $header = fgetcsv($stream, null, ',', '"', '\\');

            if (! is_array($header)) {
                throw ValidationException::withMessages([
                    'file' => 'The CSV file must include name and email columns.',
                ]);
            }

            $firstHeader = (string) ($header[0] ?? '');
            $header[0] = preg_replace('/^\xEF\xBB\xBF/', '', $firstHeader) ?? $firstHeader;
            $normalizedHeaders = array_map(
                static fn (mixed $value): string => Str::lower(trim(is_string($value) ? $value : '')),
                $header,
            );
            $nameIndex = array_search('name', $normalizedHeaders, true);
            $emailIndex = array_search('email', $normalizedHeaders, true);

            if (! is_int($nameIndex) || ! is_int($emailIndex)) {
                throw ValidationException::withMessages([
                    'file' => 'The CSV file must include name and email columns.',
                ]);
            }

            $attendees = [];
            $rowNumber = 1;

            while (($row = fgetcsv($stream, null, ',', '"', '\\')) !== false) {
                $rowNumber++;

                if (count($row) === 1 && ($row[0] === null || trim($row[0]) === '')) {
                    continue;
                }

                if (count($attendees) >= 1000) {
                    throw ValidationException::withMessages([
                        'file' => 'A CSV import may contain at most 1,000 attendee rows.',
                    ]);
                }

                $name = trim((string) ($row[$nameIndex] ?? ''));
                $email = Str::lower(trim((string) ($row[$emailIndex] ?? '')));
                $validator = Validator::make(
                    ['name' => $name, 'email' => $email],
                    [
                        'name' => ['required', 'string', 'max:255'],
                        'email' => ['required', 'email', 'max:255'],
                    ],
                );

                if ($validator->fails()) {
                    throw ValidationException::withMessages([
                        'file' => "CSV row {$rowNumber}: ".$validator->errors()->first(),
                    ]);
                }

                $attendees[] = [
                    'name' => $name,
                    'email' => $email,
                ];
            }

            if ($attendees === []) {
                throw ValidationException::withMessages([
                    'file' => 'The CSV file does not contain any attendee rows.',
                ]);
            }

            return $attendees;
        } finally {
            fclose($stream);
        }
    }

    /**
     * @param  resource  $output
     * @param  array<int, string>  $values
     */
    private function writeCsvRow($output, array $values): void
    {
        $safeValues = array_map(
            fn (string $value): string => preg_match('/^[\s\x00-\x1F]*[=+\-@]/', $value) === 1
                ? "'".$value
                : $value,
            $values,
        );

        if (fputcsv($output, $safeValues, ',', '"', '\\') === false) {
            throw new RuntimeException('Unable to write an attendee export row.');
        }
    }

    private function ensureEventIsManageable(Request $request, Event $event): void
    {
        $user = $request->user();

        abort_unless(
            $user instanceof User
                && $event->organization_id === $user->organization_id,
            404,
        );
    }
}
