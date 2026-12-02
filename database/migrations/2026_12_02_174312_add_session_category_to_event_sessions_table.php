<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_sessions', function (Blueprint $table): void {
            $table->string('session_category')->nullable()->after('track');
        });
    }

    public function down(): void
    {
        Schema::table('event_sessions', function (Blueprint $table): void {
            $table->dropColumn('session_category');
        });
    }
};
