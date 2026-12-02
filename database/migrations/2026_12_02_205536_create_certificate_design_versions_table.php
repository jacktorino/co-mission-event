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
        Schema::create('certificate_design_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('design_id')
                ->constrained('certificate_designs')
                ->cascadeOnDelete();
            $table->unsignedInteger('version_number');
            $table->json('design_configuration');
            $table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamps();

            $table->unique(['design_id', 'version_number']);
            $table->index(['design_id', 'created_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('certificate_design_versions');
    }
};
