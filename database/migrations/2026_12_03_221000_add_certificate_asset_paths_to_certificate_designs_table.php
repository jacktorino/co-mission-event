<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('certificate_designs', function (Blueprint $table): void {
            $table->string('event_logo_path')->nullable()->after('background_image_path');
            $table->string('organization_logo_path')->nullable()->after('event_logo_path');
            $table->string('decorative_artwork_path')->nullable()->after('organization_logo_path');
        });
    }

    public function down(): void
    {
        Schema::table('certificate_designs', function (Blueprint $table): void {
            $table->dropColumn([
                'event_logo_path',
                'organization_logo_path',
                'decorative_artwork_path',
            ]);
        });
    }
};
