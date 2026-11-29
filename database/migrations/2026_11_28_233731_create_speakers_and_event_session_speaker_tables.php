<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('speakers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('affiliation')->nullable();
            $table->text('biography')->nullable();
            $table->string('photo_path')->nullable();
            $table->timestamps();

            $table->index(['organization_id', 'name']);
        });

        Schema::create('event_session_speaker', function (Blueprint $table) {
            $table->foreignId('event_session_id')->constrained()->cascadeOnDelete();
            $table->foreignId('speaker_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->primary(['event_session_id', 'speaker_id']);
            $table->index(['speaker_id', 'event_session_id']);
        });

        $sessions = DB::table('event_sessions')
            ->join('events', 'events.id', '=', 'event_sessions.event_id')
            ->whereNotNull('events.organization_id')
            ->whereNotNull('event_sessions.speakers')
            ->select([
                'event_sessions.id as session_id',
                'events.organization_id',
                'event_sessions.speakers',
            ])
            ->orderBy('event_sessions.id')
            ->cursor();

        foreach ($sessions as $session) {
            $legacySpeakers = json_decode((string) $session->speakers, true);

            if (! is_array($legacySpeakers)) {
                continue;
            }

            foreach (array_values($legacySpeakers) as $sortOrder => $legacySpeaker) {
                if (! is_array($legacySpeaker) || ! is_string($legacySpeaker['name'] ?? null)) {
                    continue;
                }

                $name = trim($legacySpeaker['name']);

                if ($name === '') {
                    continue;
                }

                $affiliation = is_string($legacySpeaker['affiliation'] ?? null)
                    ? trim($legacySpeaker['affiliation'])
                    : null;
                $affiliation = $affiliation === '' ? null : $affiliation;
                $speakerQuery = DB::table('speakers')
                    ->where('organization_id', $session->organization_id)
                    ->where('name', $name);

                if ($affiliation === null) {
                    $speakerQuery->whereNull('affiliation');
                } else {
                    $speakerQuery->where('affiliation', $affiliation);
                }

                $speakerId = $speakerQuery->value('id');

                if ($speakerId === null) {
                    $speakerId = DB::table('speakers')->insertGetId([
                        'organization_id' => $session->organization_id,
                        'name' => $name,
                        'affiliation' => $affiliation,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }

                DB::table('event_session_speaker')->insertOrIgnore([
                    'event_session_id' => $session->session_id,
                    'speaker_id' => $speakerId,
                    'sort_order' => $sortOrder,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('event_session_speaker');
        Schema::dropIfExists('speakers');
    }
};
