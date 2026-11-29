
<?php

use App\Http\Controllers\AttendeeCommunicationController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EventAttendeeController;
use App\Http\Controllers\EventCertificateController;
use App\Http\Controllers\EventCheckinController;
use App\Http\Controllers\EventCommunicationController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\EventModuleController;
use App\Http\Controllers\EventRegistrationController;
use App\Http\Controllers\EventScheduleController;
use App\Http\Controllers\OrganizationAnalyticsController;
use App\Http\Controllers\OrganizationController;
use App\Http\Controllers\OrganizationDepartmentController;
use App\Http\Controllers\OrganizationNotificationTemplateController;
use App\Http\Controllers\OrganizationSetupController;
use App\Http\Controllers\OrganizationSpeakerController;
use App\Http\Controllers\OrganizationStaffController;
use App\Http\Controllers\OrganizationVenueController;
use App\Http\Controllers\RegistrationController;
use App\Http\Controllers\SessionRegistrationController;
use App\Http\Controllers\TicketingController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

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
        ->middleware('organization.permission:view_events')
        ->name('my-events');

    // Draft and published event creation
    Route::post('/events', [EventController::class, 'store'])
        ->middleware('organization.permission:manage_events')
        ->name('events.store');
    Route::prefix('events/{event}/registrations')
        ->name('events.registrations.')
        ->middleware('organization.permission:manage_events')
        ->scopeBindings()
        ->group(function () {
            Route::get('/', [EventRegistrationController::class, 'index'])
                ->name('index');
            Route::post('/{registration}/approve', [EventRegistrationController::class, 'approve'])
                ->name('approve');
            Route::post('/{registration}/reject', [EventRegistrationController::class, 'reject'])
                ->name('reject');
            Route::post('/{registration}/cancel', [EventRegistrationController::class, 'cancel'])
                ->name('cancel');
        });
    Route::prefix('events/{event}/attendees')
        ->name('events.attendees.')
        ->middleware('organization.permission:manage_events')
        ->scopeBindings()
        ->group(function () {
            Route::get('/', [EventAttendeeController::class, 'index'])
                ->name('index');
            Route::get('/export', [EventAttendeeController::class, 'export'])
                ->name('export');
            Route::post('/import', [EventAttendeeController::class, 'import'])
                ->name('import');
            Route::get('/check-in', [EventCheckinController::class, 'index'])
                ->name('check-in.index');
            Route::get('/check-in/roster', [EventCheckinController::class, 'roster'])
                ->middleware('throttle:60,1')
                ->name('roster');
            Route::post('/check-in/sync', [EventCheckinController::class, 'sync'])
                ->middleware('throttle:60,1')
                ->name('sync');
            Route::get('/{registration}', [EventAttendeeController::class, 'show'])
                ->name('show');
            Route::post('/{registration}/check-in', [EventAttendeeController::class, 'checkIn'])
                ->name('check-in');
            Route::delete('/{registration}/check-in', [EventAttendeeController::class, 'undoCheckIn'])
                ->name('undo-check-in');
            Route::post('/{registration}/communications', [AttendeeCommunicationController::class, 'store'])
                ->middleware('throttle:10,1')
                ->name('communications.store');
        });
    Route::prefix('events/{event}/tickets')
        ->name('events.tickets.')
        ->middleware('organization.permission:manage_events')
        ->scopeBindings()
        ->group(function () {
            Route::get('/', [TicketingController::class, 'index'])
                ->name('index');
            Route::put('/', [TicketingController::class, 'update'])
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
    Route::prefix('events/{event}/notifications')
        ->name('events.notifications.')
        ->middleware('organization.permission:manage_events')
        ->group(function () {
            Route::get('/', [EventCommunicationController::class, 'index'])
                ->name('index');
            Route::post('/announcements', [EventCommunicationController::class, 'sendAnnouncement'])
                ->middleware('throttle:10,1')
                ->name('announcements.store');
        });
    Route::prefix('events/{event}/certificates')
        ->name('events.certificates.')
        ->middleware('organization.permission:manage_events')
        ->scopeBindings()
        ->group(function () {
            Route::get('/', [EventCertificateController::class, 'index'])->name('index');
            Route::put('/', [EventCertificateController::class, 'update'])->name('update');
            Route::post('/generate', [EventCertificateController::class, 'generate'])->name('generate');
        });
    Route::prefix('events/{event}/modules')
        ->name('events.modules.')
        ->middleware('organization.permission:manage_events')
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
    Route::get('/events/{event}/edit', [EventController::class, 'edit'])
        ->middleware('organization.permission:manage_events')
        ->name('events.edit');
    Route::get('/events/{event}/schedule', [EventScheduleController::class, 'edit'])
        ->middleware('organization.permission:manage_events')
        ->name('events.schedule.edit');
    Route::put('/events/{event}/schedule', [EventScheduleController::class, 'update'])
        ->middleware('organization.permission:manage_events')
        ->name('events.schedule.update');
    Route::put('/events/{event}', [EventController::class, 'update'])
        ->middleware('organization.permission:manage_events')
        ->name('events.update');
    Route::delete('/events/{event}', [EventController::class, 'destroy'])
        ->middleware('organization.permission:manage_events')
        ->name('events.destroy');
    Route::post('/events/{event}/duplicate', [EventController::class, 'duplicate'])
        ->middleware('organization.permission:manage_events')
        ->name('events.duplicate');
    Route::post('/events/{event}/publish', [EventController::class, 'publish'])
        ->middleware('organization.permission:manage_events')
        ->name('events.publish');
    Route::post('/events/{event}/draft', [EventController::class, 'draft'])
        ->middleware('organization.permission:manage_events')
        ->name('events.draft');
    Route::post('/events/{event}/archive', [EventController::class, 'archive'])
        ->middleware('organization.permission:manage_events')
        ->name('events.archive');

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
        Route::patch('/departments/{department}', [OrganizationDepartmentController::class, 'update'])
            ->middleware('organization.permission:manage_departments')
            ->name('departments.update');
        Route::delete('/departments/{department}', [OrganizationDepartmentController::class, 'destroy'])
            ->middleware('organization.permission:manage_departments')
            ->name('departments.destroy');

        Route::resource('speakers', OrganizationSpeakerController::class)
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('organization.permission:manage_events');
        Route::resource('venues', OrganizationVenueController::class)
            ->only(['index', 'store', 'update', 'destroy'])
            ->middleware('organization.permission:manage_events');
        Route::get('/notifications', [OrganizationNotificationTemplateController::class, 'index'])
            ->middleware('organization.permission:manage_events')
            ->name('notifications.index');
        Route::put('/notifications', [OrganizationNotificationTemplateController::class, 'update'])
            ->middleware('organization.permission:manage_events')
            ->name('notifications.update');

        Route::get('/analytics', [OrganizationAnalyticsController::class, 'index'])
            ->middleware('organization.permission:view_analytics')
            ->name('analytics');
        Route::get('/analytics/export', [OrganizationAnalyticsController::class, 'export'])
            ->middleware('organization.permission:view_analytics')
            ->name('analytics.export');
    });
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
