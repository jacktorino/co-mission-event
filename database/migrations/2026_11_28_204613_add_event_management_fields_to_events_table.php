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
        Schema::table('events', function (Blueprint $table) {
            $table->string('timezone', 64)->default('UTC');
            $table->string('visibility', 16)->default('public');
            $table->string('banner_path')->nullable();
            $table->json('gallery_paths')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn([
                'timezone',
                'visibility',
                'banner_path',
                'gallery_paths',
            ]);
        });
    }
};
