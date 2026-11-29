<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('venues', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->string('name', 200);
            $table->string('type', 20);
            $table->text('address')->nullable();
            $table->text('meeting_url')->nullable();
            $table->unsignedInteger('capacity')->nullable();
            $table->text('seating_arrangement')->nullable();
            $table->json('facilities')->nullable();
            $table->string('map_url')->nullable();
            $table->string('map_image_path')->nullable();
            $table->timestamps();

            $table->index(['organization_id', 'name']);
        });

        Schema::create('event_venue', function (Blueprint $table) {
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('venue_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->primary(['event_id', 'venue_id']);
            $table->index(['venue_id', 'event_id']);
        });

        Schema::table('event_sessions', function (Blueprint $table) {
            $table->foreignId('venue_id')
                ->nullable()
                ->constrained('venues')
                ->nullOnDelete();
            $table->index(['event_id', 'venue_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_venue');

        Schema::table('event_sessions', function (Blueprint $table) {
            $table->dropIndex(['event_id', 'venue_id']);
            $table->dropConstrainedForeignId('venue_id');
        });

        Schema::dropIfExists('venues');
    }
};
