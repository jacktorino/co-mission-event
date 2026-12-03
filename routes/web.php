
<?php

use App\Http\Controllers\AttendeeCommunicationController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DemoController;
use App\Http\Controllers\EmailVerificationController;
use App\Http\Controllers\EventAttendeeController;
use App\Http\Controllers\EventCertificateController;
use App\Http\Controllers\EventCheckinController;
use App\Http\Controllers\EventCommunicationController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\EventModuleController;
use App\Http\Controllers\EventPlanController;
use App\Http\Controllers\EventPlanRoleController;
use App\Http\Controllers\EventPlanTaskController;
use App\Http\Controllers\EventProgramDesignerController;
use App\Http\Controllers\EventRegistrationController;
use App\Http\Controllers\EventScheduleController;
use App\Http\Controllers\EventStaffController;
use App\Http\Controllers\GoogleAuthenticationController;
use App\Http\Controllers\NicaChatController;
use App\Http\Controllers\NicaController;
use App\Http\Controllers\NicaKnowledgeController;
use App\Http\Controllers\OrganizationAnalyticsController;
use App\Http\Controllers\OrganizationController;
use App\Http\Controllers\OrganizationDepartmentController;
use App\Http\Controllers\OrganizationNotificationTemplateController;
use App\Http\Controllers\OrganizationSetupController;
use App\Http\Controllers\OrganizationSpeakerController;
use App\Http\Controllers\OrganizationStaffController;
use App\Http\Controllers\OrganizationVenueController;
use App\Http\Controllers\PlatformUserController;
use App\Http\Controllers\RegistrationController;
use App\Http\Controllers\SessionRegistrationController;
use App\Http\Controllers\TicketingController;
use App\Http\Controllers\WelcomeController;
use Illuminate\Support\Facades\Route;

Route::get('/', WelcomeController::class)->name('home');

Route::get('/email/verify-account/{user}/{hash}', EmailVerificationController::class)
    ->middleware(['signed', 'throttle:6,1'])
    ->name('verification.public');

Route::get('/auth/google/redirect', [GoogleAuthenticationController::class, 'redirect'])
    ->middleware('guest')
    ->name('auth.google.redirect');
Route::get('/auth/google/callback', [GoogleAuthenticationController::class, 'callback'])
    ->middleware('guest')
    ->name('auth.google.callback');

Route::get('/events/{eventId}', [EventController::class, 'manage'])
    ->whereNumber('eventId')
    ->middleware(['auth', 'verified', 'organization.setup'])
    ->name('events.manage');
Route::get('/events/{event:slug}/qr', [EventController::class, 'qrCode'])
    ->name('events.qr');
Route::get('/events/{event:slug}', [EventController::class, 'show'])
    ->name('events.show');
Route::post('/events/{event:slug}/registrations', [RegistrationController::class, 'store'])
    ->middleware('throttle:10,1')
    ->name('events.registrations.store');
Route::get('/registrations/{registration}/{token}', [RegistrationController::class, 'show'])
    ->name('registrations.show');
Route::get('/registrations/{registration}/{token}/ticket-qr', [
    RegistrationController::class,
    'ticketQr',
])->name('registrations.qr');
Route::get('/certificates/{certificate:identifier}', [EventCertificateController::class, 'show'])
    ->name('certificates.show');
Route::post('/events/{event}/registrations/{registration}/{token}/cancel', [
    RegistrationController::class,
    'cancel',
])->scopeBindings()->middleware('throttle:10,1')->name('registrations.cancel');
Route::post('/events/{event}/registrations/{registration}/{token}/sessions', [
    SessionRegistrationController::class,
    'update',
])->scopeBindings()->middleware('throttle:10,1')->name('registrations.sessions.update');

Route::middleware(['auth', 'verified', 'organization.setup'])->group(function () {
    // Organizer Home – category selection screen
    Route::get('/dashboard', [DashboardController::class, 'index'])
        ->name('dashboard');

    // Organizer's created events
    Route::get('/my-events', [DashboardController::class, 'myEvents'])
        ->name('my-events');

    Route::get('/event-calendar', [DashboardController::class, 'calendar'])
        ->name('event-calendar');

    // Draft and published event creation
    Route::post('/events', [EventController::class, 'store'])
        ->middleware('organization.permission:manage_events')
        ->name('events.store');
    Route::prefix('events/{event}/registrations')
        ->name('events.registrations.')
        ->middleware('event.permission:manage_registrations')
        ->scopeBindings()
        ->group(function () {
            Route::get('/', [EventRegistrationController::class, 'index'])
                ->name('index');
            Route::get('/{registration}/ticket-qr', [EventRegistrationController::class, 'ticketQr'])
                ->name('ticket-qr');
            Route::post('/{registration}/ticket-email', [EventRegistrationController::class, 'resendTicket'])
                ->name('ticket-email');
            Route::post('/{registration}/approve', [EventRegistrationController::class, 'approve'])
                ->name('approve');
            Route::post('/{registration}/reject', [EventRegistrationController::class, 'reject'])
                ->name('reject');
            Route::post('/{registration}/cancel', [EventRegistrationController::class, 'cancel'])
                ->name('cancel');
        });
    Route::prefix('events/{event}/attendees')
        ->name('events.attendees.')
        ->scopeBindings()
        ->group(function () {
            Route::get('/', [EventAttendeeController::class, 'index'])
                ->middleware('event.permission:manage_attendees')
                ->name('index');
            Route::get('/export', [EventAttendeeController::class, 'export'])
                ->middleware('event.permission:manage_attendees')
                ->name('export');
            Route::post('/import', [EventAttendeeController::class, 'import'])
                ->middleware('event.permission:manage_attendees')
                ->name('import');
            Route::get('/check-in', [EventCheckinController::class, 'index'])
                ->middleware('event.permission:manage_checkins')
                ->name('check-in.index');
            Route::get('/check-in/roster', [EventCheckinController::class, 'roster'])
                ->middleware('throttle:60,1')
                ->middleware('event.permission:manage_checkins')
                ->name('roster');
            Route::post('/check-in/sync', [EventCheckinController::class, 'sync'])
                ->middleware('throttle:60,1')
                ->middleware('event.permission:manage_checkins')
                ->name('sync');
            Route::get('/{registration}', [EventAttendeeController::class, 'show'])
                ->middleware('event.permission:manage_attendees')
                ->name('show');
            Route::post('/{registration}/check-in', [EventAttendeeController::class, 'checkIn'])
                ->middleware('event.permission:manage_checkins')
                ->name('check-in');
            Route::delete('/{registration}/check-in', [EventAttendeeController::class, 'undoCheckIn'])
                ->middleware('event.permission:manage_checkins')
                ->name('undo-check-in');
            Route::post('/{registration}/communications', [AttendeeCommunicationController::class, 'store'])
                ->middleware('event.permission:manage_attendees')
                ->middleware('throttle:10,1')
                ->name('communications.store');
        });
    Route::prefix('events/{event}/tickets')
        ->name('events.tickets.')
        ->middleware('event.permission:manage_tickets')
        ->scopeBindings()
        ->group(function () {
            Route::get('/', [TicketingController::class, 'index'])
                ->name('index');
            Route::post('/payment-qr/{provider}', [TicketingController::class, 'uploadPaymentQr'])
                ->whereIn('provider', ['gcash', 'maya'])
                ->name('payment-qr.store');
            Route::match(['post', 'put'], '/', [TicketingController::class, 'update'])
                ->name('update');
            Route::get('/orders/{ticketOrder}/proof', [TicketingController::class, 'proof'])
                ->name('proof');
            Route::post('/orders/{ticketOrder}/payment/approve', [TicketingController::class, 'approvePayment'])
                ->name('payments.approve');
            Route::post('/orders/{ticketOrder}/payment/reject', [TicketingController::class, 'rejectPayment'])
                ->name('payments.reject');
            Route::post('/orders/{ticketOrder}/refund', [TicketingController::class, 'refund'])
                ->name('refund');
        });
    Route::prefix('events/{event}/payments')
        ->name('events.payments.')
        ->middleware('event.permission:manage_tickets')
        ->scopeBindings()
        ->group(function () {
            Route::get('/', [TicketingController::class, 'payments'])
                ->name('index');
        });
    Route::prefix('events/{event}/notifications')
        ->name('events.notifications.')
        ->middleware('event.permission:manage_event_features')
        ->group(function () {
            Route::get('/', [EventCommunicationController::class, 'index'])
                ->name('index');
            Route::post('/announcements', [EventCommunicationController::class, 'sendAnnouncement'])
                ->middleware('throttle:10,1')
                ->name('announcements.store');
        });
    Route::prefix('events/{event}/certificates')
        ->name('events.certificates.')
        ->middleware('event.permission:manage_event_features')
        ->scopeBindings()
        ->group(function () {
            Route::get('/', [EventCertificateController::class, 'index'])->name('index');
            Route::put('/', [EventCertificateController::class, 'update'])->name('update');
            Route::post('/generate', [EventCertificateController::class, 'generate'])->name('generate');
            Route::post('/issue', [EventCertificateController::class, 'issueBulk'])->name('issue');
            Route::post('/recipients/{registration}/issue', [EventCertificateController::class, 'issueRecipient'])
                ->whereNumber('registration')
                ->name('recipients.issue');
            Route::get('/recipients/{registration}/preview', [EventCertificateController::class, 'previewRecipient'])
                ->whereNumber('registration')
                ->name('recipients.preview');
            Route::post('/{certificate}/reissue', [EventCertificateController::class, 'reissueRecipient'])
                ->whereNumber('certificate')
                ->name('reissue');
            Route::post('/{certificate}/revoke', [EventCertificateController::class, 'revokeCertificate'])
                ->whereNumber('certificate')
                ->name('revoke');
        });
    Route::prefix('events/{event}/modules')
        ->name('events.modules.')
        ->middleware('event.permission:manage_event_features')
        ->scopeBindings()
        ->group(function () {
            Route::get('/', [EventModuleController::class, 'index'])->name('index');
            Route::put('/', [EventModuleController::class, 'updateModules'])->name('update');
            Route::get('/{module}', [EventModuleController::class, 'show'])->name('show');
            Route::post('/{module}/items', [EventModuleController::class, 'storeItem'])->name('items.store');
            Route::patch('/{module}/items/{item}', [EventModuleController::class, 'updateItem'])
                ->whereNumber('item')
                ->name('items.update');
            Route::delete('/{module}/items/{item}', [EventModuleController::class, 'destroyItem'])
                ->whereNumber('item')
                ->name('items.destroy');
        });
    Route::prefix('events/{event}/plan')
        ->name('events.plan.')
        ->middleware('event.permission:manage_event_features')
        ->group(function () {
            Route::get('/', [EventPlanController::class, 'index'])->name('index');
            Route::post('/tasks', [EventPlanTaskController::class, 'store'])->name('tasks.store');
            Route::patch('/tasks/{task}', [EventPlanTaskController::class, 'update'])->name('tasks.update');
            Route::delete('/tasks/{task}', [EventPlanTaskController::class, 'destroy'])->name('tasks.destroy');
            Route::post('/roles', [EventPlanRoleController::class, 'store'])->name('roles.store');
            Route::patch('/roles/{role}', [EventPlanRoleController::class, 'update'])->name('roles.update');
            Route::delete('/roles/{role}', [EventPlanRoleController::class, 'destroy'])->name('roles.destroy');
        });
    Route::get('/events/{event}/edit', [EventController::class, 'edit'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.edit');
    Route::get('/events/{event}/schedule', [EventScheduleController::class, 'edit'])
        ->middleware('event.permission:manage_schedule')
        ->name('events.schedule.edit');
    Route::put('/events/{event}/schedule', [EventScheduleController::class, 'update'])
        ->middleware('event.permission:manage_schedule')
        ->name('events.schedule.update');
    Route::get('/events/{event}/program-designer', [EventProgramDesignerController::class, 'edit'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.program-designer.edit');
    Route::put('/events/{event}/program-designer', [EventProgramDesignerController::class, 'update'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.program-designer.update');
    Route::post('/events/{event}/program-designer/publish', [EventProgramDesignerController::class, 'publish'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.program-designer.publish');
    Route::post('/events/{event}/program-designer/unpublish', [EventProgramDesignerController::class, 'unpublish'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.program-designer.unpublish');
    Route::post('/events/{event}/program-designer/versions/{version}/restore', [EventProgramDesignerController::class, 'restore'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.program-designer.restore');
    Route::put('/events/{event}', [EventController::class, 'update'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.update');
    Route::delete('/events/{event}', [EventController::class, 'destroy'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.destroy');
    Route::post('/events/{event}/duplicate', [EventController::class, 'duplicate'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.duplicate');
    Route::post('/events/{event}/publish', [EventController::class, 'publish'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.publish');
    Route::post('/events/{event}/draft', [EventController::class, 'draft'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.draft');
    Route::post('/events/{event}/archive', [EventController::class, 'archive'])
        ->middleware('event.permission:manage_event_features')
        ->name('events.archive');
    Route::put('/events/{event}/staff/{user}', [EventStaffController::class, 'update'])
        ->middleware('organization.permission:manage_permissions')
        ->name('events.staff.update');
    Route::patch('/events/{event}/staff/{user}/permissions', [EventStaffController::class, 'permissions'])
        ->middleware('organization.permission:manage_permissions')
        ->name('events.staff.permissions');
    Route::delete('/events/{event}/staff/{user}', [EventStaffController::class, 'destroy'])
        ->middleware('organization.permission:manage_permissions')
        ->name('events.staff.destroy');

    Route::prefix('organization')->name('organization.')->group(function () {
        Route::get('/', [OrganizationController::class, 'index'])
            ->name('index');
        Route::patch('/', [OrganizationController::class, 'update'])
            ->middleware('organization.permission:manage_profile')
            ->name('update');

        Route::get('/staff', [OrganizationStaffController::class, 'index'])
            ->middleware('organization.permission:manage_staff')
            ->name('staff.index');
        Route::post('/staff/invitations', [OrganizationStaffController::class, 'invite'])
            ->middleware('organization.permission:manage_staff')
            ->name('staff.invite');
        Route::patch('/staff/{member}', [OrganizationStaffController::class, 'updateMember'])
            ->middleware('organization.permission:manage_staff')
            ->name('staff.update');
        Route::delete('/staff/{member}', [OrganizationStaffController::class, 'removeMember'])
            ->middleware('organization.permission:manage_staff')
            ->name('staff.remove');
        Route::delete('/invitations/{invitation}', [OrganizationStaffController::class, 'revokeInvitation'])
            ->middleware('organization.permission:manage_staff')
            ->name('invitations.revoke');

        Route::get('/departments', [OrganizationDepartmentController::class, 'index'])
            ->middleware('organization.permission:manage_departments')
            ->name('departments.index');
        Route::post('/departments', [OrganizationDepartmentController::class, 'store'])
            ->middleware('organization.permission:manage_departments')
            ->name('departments.store');
        Route::post('/departments/{department}/staff', [OrganizationDepartmentController::class, 'assignStaff'])
            ->middleware('organization.permission:manage_departments')
            ->name('departments.staff.store');
        Route::patch('/departments/{department}', [OrganizationDepartmentController::class, 'update'])
            ->middleware('organization.permission:manage_departments')
            ->name('departments.update');
        Route::delete('/departments/{department}', [OrganizationDepartmentController::class, 'destroy'])
            ->middleware('organization.permission:manage_departments')
            ->name('departments.destroy');

        Route::resource('speakers', OrganizationSpeakerController::class)
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('organization.permission:manage_event_features');
        Route::resource('venues', OrganizationVenueController::class)
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('organization.permission:manage_event_features');
        Route::get('/notifications', [OrganizationNotificationTemplateController::class, 'index'])
            ->middleware('organization.permission:manage_event_features')
            ->name('notifications.index');
        Route::put('/notifications', [OrganizationNotificationTemplateController::class, 'update'])
            ->middleware('organization.permission:manage_event_features')
            ->name('notifications.update');

        Route::get('/analytics', [OrganizationAnalyticsController::class, 'index'])
            ->middleware('organization.permission:view_analytics')
            ->name('analytics');
        Route::get('/analytics/export', [OrganizationAnalyticsController::class, 'export'])
            ->middleware('organization.permission:view_analytics')
            ->name('analytics.export');
    });
});

Route::middleware(['auth', 'verified', 'platform.admin'])
    ->get('/admin/nica/status', [NicaController::class, 'status'])
    ->name('admin.nica.status');

Route::middleware(['auth', 'verified'])
    ->prefix('nica')
    ->name('nica.')
    ->group(function () {
        Route::get('/status', [NicaChatController::class, 'status'])->name('status');
        Route::get('/conversation', [NicaChatController::class, 'current'])->name('conversation.current');
        Route::post('/conversations', [NicaChatController::class, 'store'])->name('conversations.store');
        Route::delete('/conversations/{conversation}', [NicaChatController::class, 'destroy'])->name('conversations.destroy');
        Route::post('/conversations/{conversation}/messages', [NicaChatController::class, 'send'])
            ->name('conversations.messages.store');
    });

Route::middleware(['auth', 'verified', 'platform.admin'])
    ->prefix('platform')
    ->name('platform.')
    ->group(function () {
        Route::resource('users', PlatformUserController::class)
            ->only(['index', 'store', 'update', 'destroy']);
        Route::delete('/users/{user}/permanently', [PlatformUserController::class, 'forceDestroy'])
            ->name('users.force-destroy');
        Route::post('/users/{user}/restore', [PlatformUserController::class, 'restore'])
            ->name('users.restore');
    });

Route::middleware(['auth', 'verified', 'platform.admin'])
    ->prefix('platform/demo-center')
    ->name('platform.demo-center.')
    ->group(function () {
        Route::get('/', [DemoController::class, 'index'])->name('index');
        Route::post('/initialize', [DemoController::class, 'initialize'])->name('initialize');
        Route::post('/reset', [DemoController::class, 'reset'])->name('reset');
        Route::post('/role', [DemoController::class, 'switchRole'])->name('role.switch');
        Route::post('/role/exit', [DemoController::class, 'exitRole'])->name('role.exit');
    });

Route::middleware(['auth', 'verified', 'platform.admin'])
    ->prefix('platform/nica')
    ->name('platform.nica.')
    ->group(function () {
        Route::get('/', [NicaKnowledgeController::class, 'index'])->name('index');
        Route::post('/faqs', [NicaKnowledgeController::class, 'store'])->name('faqs.store');
        Route::put('/faqs/{faq}', [NicaKnowledgeController::class, 'update'])->name('faqs.update');
        Route::post('/faqs/{faq}/duplicate', [NicaKnowledgeController::class, 'duplicate'])->name('faqs.duplicate');
        Route::post('/faqs/{faq}/publish', [NicaKnowledgeController::class, 'publish'])->name('faqs.publish');
        Route::post('/faqs/{faq}/unpublish', [NicaKnowledgeController::class, 'unpublish'])->name('faqs.unpublish');
        Route::post('/faqs/{faq}/archive', [NicaKnowledgeController::class, 'archive'])->name('faqs.archive');
        Route::delete('/faqs/{faq}', [NicaKnowledgeController::class, 'destroy'])->name('faqs.destroy');
        Route::post('/categories', [NicaKnowledgeController::class, 'storeCategory'])->name('categories.store');
        Route::put('/categories/{category}', [NicaKnowledgeController::class, 'updateCategory'])->name('categories.update');
        Route::delete('/categories/{category}', [NicaKnowledgeController::class, 'destroyCategory'])->name('categories.destroy');
    });

Route::middleware(['auth', 'verified', 'organization.setup'])->group(function () {
    Route::get('/organization/setup', [OrganizationSetupController::class, 'show'])
        ->name('organization.setup.show');
    Route::post('/organization/setup', [OrganizationSetupController::class, 'store'])
        ->name('organization.setup.store');

    Route::get('/organization/invitations/{token}', [OrganizationStaffController::class, 'showInvitation'])
        ->name('organization.invitations.show');
    Route::post('/organization/invitations/{token}', [OrganizationStaffController::class, 'acceptInvitation'])
        ->name('organization.invitations.accept');
});

require __DIR__.'/settings.php';
