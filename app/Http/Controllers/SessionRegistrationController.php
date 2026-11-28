<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateSessionRegistrationsRequest;
use App\Models\Event;
use App\Models\Registration;
use App\Services\EventSessionRegistrationService;
use Illuminate\Http\RedirectResponse;

class SessionRegistrationController extends Controller
{
    public function update(
        UpdateSessionRegistrationsRequest $request,
        Event $event,
        Registration $registration,
        EventSessionRegistrationService $sessionRegistrations,
    ): RedirectResponse {
        $sessionRegistrations->reserve(
            $event,
            $registration,
            $request->sessionIds(),
        );

        return back()->with('success', 'Your session selections have been updated.');
    }
}
