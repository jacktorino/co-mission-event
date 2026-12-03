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
        Schema::create('registration_ticket_emails', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('registration_id')->constrained()->cascadeOnDelete();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('ticket_version');
            $table->string('email_type', 32);
            $table->string('recipient_email');
            $table->string('subject', 320);
            $table->string('status', 24)->default('pending');
            $table->unsignedSmallInteger('attempt_count')->default(0);
            $table->timestamp('last_attempt_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('transport_accepted_at')->nullable();
            $table->text('error_message')->nullable();
            $table->timestamps();
            $table->unique(
                ['registration_id', 'email_type', 'ticket_version'],
                'ticket_emails_registration_type_version_uq',
            );
            $table->index(['event_id', 'status'], 'ticket_emails_event_status_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('registration_ticket_emails');
    }
};
