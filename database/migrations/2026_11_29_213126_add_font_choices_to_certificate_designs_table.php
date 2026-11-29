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
        Schema::table('certificate_designs', function (Blueprint $table) {
            $table->string('title_font')->default('sans');
            $table->string('name_font')->default('serif');
            $table->string('body_font')->default('sans');
            $table->string('signer_font')->default('sans');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('certificate_designs', function (Blueprint $table) {
            $table->dropColumn(['title_font', 'name_font', 'body_font', 'signer_font']);
        });
    }
};
