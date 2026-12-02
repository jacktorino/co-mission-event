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
        Schema::table('event_program_designs', function (Blueprint $table): void {
            $table->foreignId('published_version_id')->nullable()->after('document')->constrained('event_program_versions')->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('event_program_designs', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('published_version_id');
        });
    }
};
