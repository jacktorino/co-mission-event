<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('event_program_versions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_program_design_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('version_number');
            $table->string('name')->default('Event program');
            $table->string('page_size')->default('a4');
            $table->string('orientation')->default('portrait');
            $table->json('document');
            $table->timestamp('published_at');
            $table->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(
                ['event_program_design_id', 'version_number'],
                'event_program_versions_design_version_unique',
            );
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('event_program_versions');
    }
};
