<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('nica_categories', function (Blueprint $table): void {
            $table->id();
            $table->string('category_name');
            $table->text('description')->nullable();
            $table->string('status')->default('active');
            $table->timestamps();
            $table->softDeletes();
            $table->unique('category_name', 'nica_cat_name_unique');
            $table->index('status', 'nica_cat_status_index');
        });

        Schema::create('nica_faqs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('category_id')->nullable()->constrained('nica_categories', 'id', 'nica_faq_category_fk')->nullOnDelete();
            $table->string('question', 500);
            $table->longText('approved_answer');
            $table->json('alternative_questions')->nullable();
            $table->json('keywords')->nullable();
            $table->string('related_module')->nullable();
            $table->string('status')->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users', 'id', 'nica_faq_created_by_fk')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users', 'id', 'nica_faq_updated_by_fk')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
            $table->unique(['category_id', 'question'], 'nica_faq_category_question_unique');
            $table->index(['status', 'related_module'], 'nica_faq_status_module_index');
        });

        Schema::create('nica_knowledge_sources', function (Blueprint $table): void {
            $table->id();
            $table->string('title');
            $table->longText('content');
            $table->string('source_type')->default('documentation');
            $table->string('related_module')->nullable();
            $table->string('status')->default('draft');
            $table->foreignId('created_by')->nullable()->constrained('users', 'id', 'nica_source_created_by_fk')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['status', 'related_module'], 'nica_source_status_module_index');
        });

        Schema::create('nica_conversations', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained('users', 'id', 'nica_conv_user_fk')->cascadeOnDelete();
            $table->foreignId('organization_id')->nullable()->constrained('organizations', 'id', 'nica_conv_org_fk')->nullOnDelete();
            $table->foreignId('event_id')->nullable()->constrained('events', 'id', 'nica_conv_event_fk')->nullOnDelete();
            $table->string('conversation_title')->nullable();
            $table->string('status')->default('active');
            $table->json('context')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['user_id', 'status'], 'nica_conv_user_status_index');
            $table->index(['organization_id', 'event_id'], 'nica_conv_org_event_index');
        });

        Schema::create('nica_messages', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('conversation_id')->constrained('nica_conversations', 'id', 'nica_msg_conv_fk')->cascadeOnDelete();
            $table->string('sender_type');
            $table->longText('message_content');
            $table->string('response_source')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['conversation_id', 'created_at'], 'nica_msg_conv_created_index');
        });

        Schema::create('nica_unanswered_questions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users', 'id', 'nica_unanswered_user_fk')->nullOnDelete();
            $table->foreignId('organization_id')->nullable()->constrained('organizations', 'id', 'nica_unanswered_org_fk')->nullOnDelete();
            $table->foreignId('event_id')->nullable()->constrained('events', 'id', 'nica_unanswered_event_fk')->nullOnDelete();
            $table->text('question');
            $table->string('current_module')->nullable();
            $table->string('resolution_status')->default('open');
            $table->foreignId('resolved_by')->nullable()->constrained('users', 'id', 'nica_unanswered_resolved_by_fk')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->index(['resolution_status', 'current_module'], 'nica_unanswered_status_module_index');
        });

        Schema::create('nica_feedback', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('message_id')->constrained('nica_messages', 'id', 'nica_feedback_message_fk')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users', 'id', 'nica_feedback_user_fk')->nullOnDelete();
            $table->string('feedback_type');
            $table->text('feedback_comment')->nullable();
            $table->timestamps();
            $table->softDeletes();
            $table->unique(['message_id', 'user_id'], 'nica_feedback_message_user_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('nica_feedback');
        Schema::dropIfExists('nica_unanswered_questions');
        Schema::dropIfExists('nica_messages');
        Schema::dropIfExists('nica_conversations');
        Schema::dropIfExists('nica_knowledge_sources');
        Schema::dropIfExists('nica_faqs');
        Schema::dropIfExists('nica_categories');
    }
};
