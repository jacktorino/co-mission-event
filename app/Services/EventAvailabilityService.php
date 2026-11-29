<?php

namespace App\Services;

use App\Models\Event;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class EventAvailabilityService
{
    /**
     * @return array<int, array{
     *     venue_id: int|null,
     *     venue_name: string|null,
     *     starts_at: string,
     *     ends_at: string
     * }>
     */
    public function bookingsForOrganization(
        int $organizationId,
        ?int $exceptEventId = null,
    ): array {
        $events = Event::query()
            ->where('organization_id', $organizationId)
            ->where('status', '!=', 'archived')
            ->when(
                $exceptEventId !== null,
                fn ($query) => $query->whereKeyNot($exceptEventId),
            )
            ->with([
                'venues:id,name',
                'eventSessions.venue:id,name',
            ])
            ->get(['id', 'venue', 'starts_at', 'ends_at']);
        $bookings = [];

        foreach ($events as $event) {
            $startsAt = $event->starts_at->copy();
            $endsAt = $event->ends_at?->copy() ?? $startsAt->copy()->addHour();

            foreach ($event->venues as $venue) {
                $bookings[] = [
                    'venue_id' => $venue->id,
                    'venue_name' => $venue->name,
                    'starts_at' => $startsAt->toIso8601String(),
                    'ends_at' => $endsAt->toIso8601String(),
                ];
            }

            if ($event->venues->isEmpty() && filled($event->venue)) {
                $bookings[] = [
                    'venue_id' => null,
                    'venue_name' => trim($event->venue),
                    'starts_at' => $startsAt->toIso8601String(),
                    'ends_at' => $endsAt->toIso8601String(),
                ];
            }

            foreach ($event->eventSessions as $session) {
                if ($session->venue_id === null) {
                    continue;
                }

                $bookings[] = [
                    'venue_id' => $session->venue_id,
                    'venue_name' => $session->venue?->name,
                    'starts_at' => $session->starts_at->toIso8601String(),
                    'ends_at' => $session->ends_at->toIso8601String(),
                ];
            }
        }

        return $bookings;
    }

    /**
     * @param  array<int, array{
     *     venue_id: int|null,
     *     venue_name: string|null,
     *     starts_at: string,
     *     ends_at: string
     * }>  $bookings
     * @param  array<int, int|string>  $venueIds
     */
    public function overlapsBooking(
        array $bookings,
        array $venueIds,
        ?string $venueName,
        Carbon $startsAt,
        Carbon $endsAt,
    ): bool {
        foreach ($bookings as $booking) {
            if (
                ! $this->matchesVenue($booking, $venueIds, $venueName)
                || ! $startsAt->lt(Carbon::parse($booking['ends_at']))
                || ! $endsAt->gt(Carbon::parse($booking['starts_at']))
            ) {
                continue;
            }

            return true;
        }

        return false;
    }

    /**
     * @param  array<int, array{
     *     venue_id: int|null,
     *     venue_name: string|null,
     *     starts_at: string,
     *     ends_at: string
     * }>  $bookings
     * @param  array<int, int|string>  $venueIds
     */
    public function instantIsBooked(
        array $bookings,
        array $venueIds,
        ?string $venueName,
        Carbon $instant,
    ): bool {
        foreach ($bookings as $booking) {
            if (
                ! $this->matchesVenue($booking, $venueIds, $venueName)
                || $instant->lt(Carbon::parse($booking['starts_at']))
                || ! $instant->lt(Carbon::parse($booking['ends_at']))
            ) {
                continue;
            }

            return true;
        }

        return false;
    }

    /**
     * @param  array{
     *     venue_id: int|null,
     *     venue_name: string|null,
     *     starts_at: string,
     *     ends_at: string
     * }  $booking
     * @param  array<int, int|string>  $venueIds
     */
    private function matchesVenue(
        array $booking,
        array $venueIds,
        ?string $venueName,
    ): bool {
        $normalizedVenueIds = array_map('intval', $venueIds);

        if ($booking['venue_id'] !== null && in_array($booking['venue_id'], $normalizedVenueIds, true)) {
            return true;
        }

        return filled($venueName)
            && filled($booking['venue_name'])
            && Str::lower(trim($booking['venue_name'])) === Str::lower(trim($venueName));
    }
}
