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
        Schema::table('events', function (Blueprint $table): void {
            $table->decimal('location_latitude', 10, 7)->nullable()->after('venue');
            $table->decimal('location_longitude', 10, 7)->nullable()->after('location_latitude');
            $table->string('location_place_id')->nullable()->after('location_longitude');
        });

        Schema::table('venues', function (Blueprint $table): void {
            $table->decimal('latitude', 10, 7)->nullable()->after('address');
            $table->decimal('longitude', 10, 7)->nullable()->after('latitude');
            $table->string('place_id')->nullable()->after('longitude');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('venues', function (Blueprint $table): void {
            $table->dropColumn(['latitude', 'longitude', 'place_id']);
        });

        Schema::table('events', function (Blueprint $table): void {
            $table->dropColumn([
                'location_latitude',
                'location_longitude',
                'location_place_id',
            ]);
        });
    }
};
