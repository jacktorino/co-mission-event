<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Registration;
use App\Models\TicketOrder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OrganizationAnalyticsController extends Controller
{
    public function index(Request $request): Response
    {
        $organization = $request->user()->organization;
        abort_unless($organization !== null, 404);
        $organizationId = $organization->id;
        $registrations = $this->registrationsForOrganization($organizationId);
        $confirmedRegistrations = (clone $registrations)->where('status', 'confirmed');
        $summary = $this->summary($organizationId, $registrations, $confirmedRegistrations);

        return Inertia::render('organization/analytics', [
            'summary' => $summary,
            'registrationTrend' => $this->monthlyTrend($registrations, 'registered_at'),
            'checkInTrend' => $this->monthlyTrend(
                (clone $confirmedRegistrations)->whereNotNull('checked_in_at'),
                'checked_in_at',
            ),
            'eventPerformance' => $this->eventPerformanceQuery($organizationId)
                ->orderByDesc('registrations_count')
                ->orderByDesc('starts_at')
                ->limit(10)
                ->get()
                ->map(fn (Event $event): array => $this->eventPerformanceRow($event)),
            'recentEvents' => Event::query()
                ->where('organization_id', $organizationId)
                ->withCount('registrations')
                ->latest()
                ->limit(5)
                ->get(['id', 'title', 'status', 'starts_at']),
            'eventsByStatus' => Event::query()
                ->where('organization_id', $organizationId)
                ->selectRaw('status, count(*) as total')
                ->groupBy('status')
                ->orderBy('status')
                ->get(),
            'exportUrl' => route('organization.analytics.export'),
            'permissions' => [
                'manageStaff' => $request->user()->hasOrganizationPermission('manage_staff'),
                'manageDepartments' => $request->user()->hasOrganizationPermission('manage_departments'),
                'viewAnalytics' => true,
            ],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $organization = $request->user()->organization;
        abort_unless($organization !== null, 404);
        $organizationId = $organization->id;
        $registrations = $this->registrationsForOrganization($organizationId);
        $confirmedRegistrations = (clone $registrations)->where('status', 'confirmed');
        $summary = $this->summary($organizationId, $registrations, $confirmedRegistrations);
        $events = $this->eventPerformanceQuery($organizationId)->orderBy('id');
        $filename = 'organizer-report-'.$organization->slug.'-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use (
            $events,
            $summary,
        ): void {
            $output = fopen('php://output', 'wb');

            if (! is_resource($output)) {
                throw new RuntimeException('Unable to open the organizer report stream.');
            }

            try {
                if (fwrite($output, "\xEF\xBB\xBF") === false) {
                    throw new RuntimeException('Unable to write the organizer report header.');
                }

                $this->writeCsvRow($output, [
                    'Event ID',
                    'Event title',
                    'Status',
                    'Event date',
                    'Total events',
                    'Total registrations',
                    'Confirmed registrations',
                    'Attendees checked in',
                    'Attendance rate (%)',
                    'Ticket revenue (PHP)',
                ]);

                foreach ($events->lazyById(200) as $event) {
                    $row = $this->eventPerformanceRow($event);
                    $this->writeCsvRow($output, [
                        $event->id,
                        $event->title,
                        $event->status,
                        $event->starts_at->toDateString(),
                        1,
                        $row['registrations'],
                        $row['confirmedRegistrations'],
                        $row['attendees'],
                        $row['attendanceRate'],
                        number_format($row['ticketRevenueCents'] / 100, 2, '.', ''),
                    ]);
                }

                $this->writeCsvRow($output, [
                    '',
                    'Organization total',
                    '',
                    '',
                    $summary['events'],
                    $summary['registrations'],
                    $summary['confirmedRegistrations'],
                    $summary['attendees'],
                    $summary['attendanceRate'],
                    number_format($summary['ticketRevenueCents'] / 100, 2, '.', ''),
                ]);
            } finally {
                fclose($output);
            }
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** @return Builder<Registration> */
    private function registrationsForOrganization(int $organizationId): Builder
    {
        return Registration::query()->whereHas(
            'event',
            fn (Builder $events): Builder => $events->where('organization_id', $organizationId),
        );
    }

    /**
     * @param  Builder<Registration>  $registrations
     * @param  Builder<Registration>  $confirmedRegistrations
     * @return array{
     *     events: int,
     *     publishedEvents: int,
     *     draftEvents: int,
     *     members: int,
     *     departments: int,
     *     registrations: int,
     *     confirmedRegistrations: int,
     *     attendees: int,
     *     awaitingCheckIn: int,
     *     attendanceRate: float,
     *     ticketRevenueCents: int
     * }
     */
    private function summary(
        int $organizationId,
        Builder $registrations,
        Builder $confirmedRegistrations,
    ): array {
        $eventCount = Event::query()->where('organization_id', $organizationId)->count();
        $publishedEventCount = Event::query()
            ->where('organization_id', $organizationId)
            ->where('status', 'published')
            ->count();
        $draftEventCount = Event::query()
            ->where('organization_id', $organizationId)
            ->where('status', 'draft')
            ->count();
        $registrationCount = (clone $registrations)->count();
        $confirmedCount = (clone $confirmedRegistrations)->count();
        $attendeeCount = (clone $confirmedRegistrations)->whereNotNull('checked_in_at')->count();

        return [
            'events' => $eventCount,
            'publishedEvents' => $publishedEventCount,
            'draftEvents' => $draftEventCount,
            'members' => DB::table('users')->where('organization_id', $organizationId)->count(),
            'departments' => DB::table('departments')->where('organization_id', $organizationId)->count(),
            'registrations' => $registrationCount,
            'confirmedRegistrations' => $confirmedCount,
            'attendees' => $attendeeCount,
            'awaitingCheckIn' => max(0, $confirmedCount - $attendeeCount),
            'attendanceRate' => $confirmedCount === 0
                ? 0.0
                : round(($attendeeCount / $confirmedCount) * 100, 1),
            'ticketRevenueCents' => (int) TicketOrder::query()
                ->where('status', 'paid')
                ->whereHas(
                    'event',
                    fn (Builder $events): Builder => $events->where('organization_id', $organizationId),
                )
                ->sum('total_cents'),
        ];
    }

    /** @return Builder<Event> */
    private function eventPerformanceQuery(int $organizationId): Builder
    {
        return Event::query()
            ->where('organization_id', $organizationId)
            ->select(['id', 'title', 'status', 'starts_at'])
            ->withCount([
                'registrations',
                'registrations as confirmed_registrations_count' => fn (Builder $registrations): Builder => $registrations
                    ->where('status', 'confirmed'),
                'registrations as attendees_count' => fn (Builder $registrations): Builder => $registrations
                    ->where('status', 'confirmed')
                    ->whereNotNull('checked_in_at'),
            ])
            ->withSum([
                'ticketOrders as ticket_revenue_cents' => fn (Builder $orders): Builder => $orders
                    ->where('status', 'paid'),
            ], 'total_cents');
    }

    /**
     * @return array{
     *     id: int,
     *     title: string,
     *     status: string,
     *     starts_at: string,
     *     registrations: int,
     *     confirmedRegistrations: int,
     *     attendees: int,
     *     attendanceRate: float,
     *     ticketRevenueCents: int
     * }
     */
    private function eventPerformanceRow(Event $event): array
    {
        $confirmedRegistrations = (int) $event->getAttribute('confirmed_registrations_count');
        $attendees = (int) $event->getAttribute('attendees_count');

        return [
            'id' => $event->id,
            'title' => $event->title,
            'status' => $event->status,
            'starts_at' => $event->starts_at->toIso8601String(),
            'registrations' => (int) $event->registrations_count,
            'confirmedRegistrations' => $confirmedRegistrations,
            'attendees' => $attendees,
            'attendanceRate' => $confirmedRegistrations === 0
                ? 0.0
                : round(($attendees / $confirmedRegistrations) * 100, 1),
            'ticketRevenueCents' => (int) ($event->ticket_revenue_cents ?? 0),
        ];
    }

    /**
     * @param  Builder<Registration>  $registrations
     * @param  'registered_at'|'checked_in_at'  $dateColumn
     * @return array<int, array{month: string, label: string, total: int}>
     */
    private function monthlyTrend(Builder $registrations, string $dateColumn): array
    {
        $start = now()->startOfMonth()->subMonths(11);
        $end = now();
        $monthExpression = $this->monthExpression($dateColumn);
        $totals = (clone $registrations)
            ->whereBetween($dateColumn, [$start, $end])
            ->selectRaw("{$monthExpression} as month_key, count(*) as total")
            ->groupBy('month_key')
            ->orderBy('month_key')
            ->pluck('total', 'month_key');

        return collect(range(0, 11))
            ->map(function (int $offset) use ($start, $totals): array {
                $month = $start->copy()->addMonths($offset);
                $key = $month->format('Y-m');

                return [
                    'month' => $key,
                    'label' => $month->format('M'),
                    'total' => (int) ($totals->get($key) ?? 0),
                ];
            })
            ->all();
    }

    /**
     * @param  'registered_at'|'checked_in_at'  $dateColumn
     * @return literal-string
     */
    private function monthExpression(string $dateColumn): string
    {
        return match (DB::connection()->getDriverName()) {
            'sqlite' => "strftime('%Y-%m', {$dateColumn})",
            'mysql', 'mariadb' => "DATE_FORMAT({$dateColumn}, '%Y-%m')",
            'pgsql' => "to_char(date_trunc('month', {$dateColumn}), 'YYYY-MM')",
            'sqlsrv' => "FORMAT({$dateColumn}, 'yyyy-MM')",
            default => "DATE_FORMAT({$dateColumn}, '%Y-%m')",
        };
    }

    /**
     * @param  resource  $output
     * @param  array<int, int|float|string>  $values
     */
    private function writeCsvRow($output, array $values): void
    {
        $safeValues = array_map(static function (int|float|string $value): string {
            $value = (string) $value;

            return preg_match('/^[\x00-\x20]*[=+\-@]/u', $value) === 1
                ? "'{$value}"
                : $value;
        }, $values);

        if (fputcsv($output, $safeValues, ',', '"', '\\') === false) {
            throw new RuntimeException('Unable to write an organizer report row.');
        }
    }
}
