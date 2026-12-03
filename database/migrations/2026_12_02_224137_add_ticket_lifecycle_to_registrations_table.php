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
        Schema::table('registrations', function (Blueprint $table): void {
            $table->string('ticket_status', 24)->default('active')->after('qr_token');
            $table->unsignedInteger('ticket_version')->default(1)->after('ticket_status');
            $table->timestamp('ticket_revoked_at')->nullable()->after('ticket_version');
            $table->foreignId('ticket_revoked_by')->nullable()->after('ticket_revoked_at')
                ->constrained('users')->nullOnDelete();
            $table->string('ticket_revocation_reason', 500)->nullable()->after('ticket_revoked_by');
            $table->index(['event_id', 'ticket_status'], 'registrations_event_ticket_status_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('registrations', function (Blueprint $table): void {
            $table->dropIndex('registrations_event_ticket_status_idx');
            $table->dropConstrainedForeignId('ticket_revoked_by');
            $table->dropColumn(['ticket_status', 'ticket_version', 'ticket_revoked_at', 'ticket_revocation_reason']);
        });
    }
};
