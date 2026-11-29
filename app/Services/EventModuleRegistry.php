<?php

namespace App\Services;

class EventModuleRegistry
{
    /** @return array<string, array{label: string, description: string, itemTypes: array<string, array{label: string, fields: array<int, array{key: string, label: string, type: string, options?: array<int, array{value: string, label: string}>}>}>}> */
    public function all(): array
    {
        return [
            'sports' => [
                'label' => 'Sports',
                'description' => 'Organize teams, players, fixtures, tournament progress, scores, standings, and referees.',
                'itemTypes' => [
                    'teams' => ['label' => 'Teams', 'fields' => [$this->field('coach', 'Coach'), $this->field('group', 'Division / group')]],
                    'players' => ['label' => 'Players', 'fields' => [$this->field('team', 'Team'), $this->field('position', 'Position'), $this->field('number', 'Jersey number', 'number')]],
                    'fixtures' => ['label' => 'Fixtures', 'fields' => [$this->field('home_team', 'Home team'), $this->field('away_team', 'Away team'), $this->field('starts_at', 'Date and time', 'datetime-local'), $this->field('venue', 'Venue'), $this->field('home_score', 'Home score', 'number'), $this->field('away_score', 'Away score', 'number'), $this->field('round', 'Round'), $this->field('referee', 'Referee')]],
                    'brackets' => ['label' => 'Tournament brackets', 'fields' => [$this->field('round', 'Round'), $this->field('fixture', 'Fixture'), $this->field('next_fixture', 'Advances to'), $this->field('notes', 'Notes', 'textarea')]],
                    'scores' => ['label' => 'Scores', 'fields' => [$this->field('fixture', 'Fixture'), $this->field('team', 'Team'), $this->field('score', 'Score', 'number'), $this->field('recorded_at', 'Recorded at', 'datetime-local')]],
                    'standings' => ['label' => 'Standings', 'fields' => [$this->field('played', 'Played', 'number'), $this->field('wins', 'Wins', 'number'), $this->field('draws', 'Draws', 'number'), $this->field('losses', 'Losses', 'number'), $this->field('points', 'Points', 'number'), $this->field('goal_difference', 'Goal difference', 'number')]],
                    'referees' => ['label' => 'Referees', 'fields' => [$this->field('email', 'Email', 'email'), $this->field('phone', 'Phone'), $this->field('certification', 'Certification')]],
                ],
            ],
            'private-events' => [
                'label' => 'Weddings and Private Events',
                'description' => 'Manage guest lists, invitations, RSVPs, seating, meal preferences, and guest groups.',
                'itemTypes' => [
                    'guests' => ['label' => 'Guest lists & RSVP', 'fields' => [$this->field('email', 'Email', 'email'), $this->field('phone', 'Phone'), $this->field('group', 'Guest group'), $this->field('rsvp', 'RSVP', 'select', ['pending', 'accepted', 'declined']), $this->field('meal', 'Meal preference'), $this->field('seat', 'Seat / table')]],
                    'invitations' => ['label' => 'Invitations', 'fields' => [$this->field('email', 'Email', 'email'), $this->field('sent_at', 'Sent at', 'date'), $this->field('response_status', 'Response status', 'select', ['pending', 'accepted', 'declined']), $this->field('message', 'Message', 'textarea')]],
                    'seating_plans' => ['label' => 'Seating plans', 'fields' => [$this->field('table', 'Table / section'), $this->field('capacity', 'Capacity', 'number'), $this->field('assigned_guests', 'Assigned guests', 'textarea')]],
                    'meal_preferences' => ['label' => 'Meal preferences', 'fields' => [$this->field('guest', 'Guest'), $this->field('meal', 'Meal'), $this->field('dietary_requirements', 'Dietary requirements', 'textarea')]],
                    'guest_groups' => ['label' => 'Guest groups', 'fields' => [$this->field('contact', 'Group contact'), $this->field('notes', 'Notes', 'textarea')]],
                ],
            ],
            'concerts' => [
                'label' => 'Concerts and Entertainment',
                'description' => 'Coordinate ticket tiers, seating sections, reservations, performances, artists, and entry operations.',
                'itemTypes' => [
                    'ticket_tiers' => ['label' => 'Ticket tiers', 'fields' => [$this->field('price', 'Price', 'number'), $this->field('quantity', 'Quantity', 'number'), $this->field('sales_window', 'Sales window'), $this->field('benefits', 'Benefits', 'textarea')]],
                    'seating_sections' => ['label' => 'Seating sections', 'fields' => [$this->field('capacity', 'Capacity', 'number'), $this->field('price', 'Price', 'number'), $this->field('section', 'Section / row'), $this->field('accessible', 'Accessibility notes')]],
                    'seat_reservations' => ['label' => 'Seat reservations', 'fields' => [$this->field('attendee', 'Attendee'), $this->field('section', 'Section'), $this->field('seat', 'Seat number'), $this->field('status', 'Reservation status', 'select', ['reserved', 'confirmed', 'released'])]],
                    'performances' => ['label' => 'Performance schedules', 'fields' => [$this->field('starts_at', 'Starts at', 'datetime-local'), $this->field('ends_at', 'Ends at', 'datetime-local'), $this->field('stage', 'Stage'), $this->field('artist', 'Artist')]],
                    'artists' => ['label' => 'Artist management', 'fields' => [$this->field('genre', 'Genre'), $this->field('manager', 'Manager'), $this->field('contact', 'Contact'), $this->field('notes', 'Notes', 'textarea')]],
                    'entry_control' => ['label' => 'Entry control', 'fields' => [$this->field('gate', 'Gate / entrance'), $this->field('entry_window', 'Entry window'), $this->field('staff_lead', 'Staff lead'), $this->field('notes', 'Notes', 'textarea')]],
                ],
            ],
            'academic' => [
                'label' => 'Academic Events',
                'description' => 'Coordinate departments, student participants, research presentations, tracks, certificates, and attendance.',
                'itemTypes' => [
                    'departments' => ['label' => 'Departments', 'fields' => [$this->field('chair', 'Department contact'), $this->field('email', 'Email', 'email')]],
                    'students' => ['label' => 'Student participants', 'fields' => [$this->field('student_id', 'Student ID'), $this->field('department', 'Department'), $this->field('year_level', 'Year / level'), $this->field('email', 'Email', 'email')]],
                    'research_presentations' => ['label' => 'Research presentations', 'fields' => [$this->field('authors', 'Authors'), $this->field('department', 'Department'), $this->field('track', 'Academic track'), $this->field('room', 'Room'), $this->field('starts_at', 'Presentation time', 'datetime-local'), $this->field('abstract', 'Abstract', 'textarea')]],
                    'academic_tracks' => ['label' => 'Academic tracks', 'fields' => [$this->field('chair', 'Track chair'), $this->field('room', 'Room'), $this->field('description', 'Description', 'textarea')]],
                    'certificates' => ['label' => 'Certificates', 'fields' => [$this->field('recipient', 'Recipient'), $this->field('certificate_id', 'Certificate ID'), $this->field('issued_at', 'Issued at', 'date'), $this->field('verification_url', 'Verification URL', 'url')]],
                    'attendance_records' => ['label' => 'Attendance records', 'fields' => [$this->field('participant', 'Participant'), $this->field('session', 'Session'), $this->field('checked_in_at', 'Checked in at', 'datetime-local'), $this->field('method', 'Check-in method')]],
                ],
            ],
            'exhibitions' => [
                'label' => 'Exhibitions and Trade Shows',
                'description' => 'Coordinate exhibitors, booth assignments, floor plans, sponsors, and visitor registration.',
                'itemTypes' => [
                    'exhibitors' => ['label' => 'Exhibitors', 'fields' => [$this->field('contact', 'Contact person'), $this->field('email', 'Email', 'email'), $this->field('category', 'Category'), $this->field('website', 'Website', 'url')]],
                    'booths' => ['label' => 'Booth assignments', 'fields' => [$this->field('exhibitor', 'Exhibitor'), $this->field('booth_number', 'Booth number'), $this->field('size', 'Booth size'), $this->field('location', 'Location')]],
                    'floor_plans' => ['label' => 'Floor plans', 'fields' => [$this->field('area', 'Hall / area'), $this->field('map_url', 'Floor plan URL', 'url'), $this->field('notes', 'Notes', 'textarea')]],
                    'sponsors' => ['label' => 'Sponsor management', 'fields' => [$this->field('tier', 'Sponsor tier'), $this->field('contact', 'Contact person'), $this->field('email', 'Email', 'email'), $this->field('commitment', 'Commitment', 'textarea')]],
                    'visitor_registrations' => ['label' => 'Visitor registration', 'fields' => [$this->field('email', 'Email', 'email'), $this->field('organization', 'Organization'), $this->field('visit_date', 'Visit date', 'date'), $this->field('badge_id', 'Badge ID')]],
                ],
            ],
            'virtual-hybrid' => [
                'label' => 'Virtual and Hybrid Events',
                'description' => 'Manage streaming links, meeting rooms, online attendance, session access, and networking.',
                'itemTypes' => [
                    'streaming_links' => ['label' => 'Streaming links', 'fields' => [$this->field('url', 'Stream URL', 'url'), $this->field('platform', 'Platform'), $this->field('access_note', 'Access note', 'textarea')]],
                    'meeting_rooms' => ['label' => 'Virtual meeting rooms', 'fields' => [$this->field('url', 'Room URL', 'url'), $this->field('platform', 'Platform'), $this->field('capacity', 'Capacity', 'number'), $this->field('session', 'Session')]],
                    'online_attendance' => ['label' => 'Online attendance', 'fields' => [$this->field('attendee', 'Attendee'), $this->field('session', 'Session'), $this->field('joined_at', 'Joined at', 'datetime-local'), $this->field('duration', 'Minutes attended', 'number')]],
                    'session_access' => ['label' => 'Session access', 'fields' => [$this->field('session', 'Session'), $this->field('access_group', 'Access group'), $this->field('access_url', 'Access URL', 'url'), $this->field('access_code', 'Access code')]],
                    'networking' => ['label' => 'Virtual networking', 'fields' => [$this->field('room', 'Networking room'), $this->field('topic', 'Topic'), $this->field('host', 'Host'), $this->field('url', 'Room URL', 'url')]],
                ],
            ],
        ];
    }

    /** @return array{label: string, description: string, itemTypes: array<string, array{label: string, fields: array<int, array{key: string, label: string, type: string, options?: array<int, array{value: string, label: string}>}>}>}|null */
    public function get(string $module): ?array
    {
        return $this->all()[$module] ?? null;
    }

    /** @return array<string, array{label: string, fields: array<int, array{key: string, label: string, type: string, options?: array<int, array{value: string, label: string}>}>}> */
    public function itemTypes(string $module): array
    {
        return $this->get($module)['itemTypes'] ?? [];
    }

    /**
     * @param  array<int, string>  $options
     * @return array{key: string, label: string, type: string, options?: array<int, array{value: string, label: string}>}
     */
    private function field(string $key, string $label, string $type = 'text', array $options = []): array
    {
        $field = ['key' => $key, 'label' => $label, 'type' => $type];

        if ($options !== []) {
            $field['options'] = array_map(
                static fn (string $option): array => ['value' => $option, 'label' => ucfirst($option)],
                $options,
            );
        }

        return $field;
    }
}
