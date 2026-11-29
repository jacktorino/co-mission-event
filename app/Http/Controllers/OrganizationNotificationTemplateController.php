<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateNotificationTemplatesRequest;
use App\Services\NotificationTemplateService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class OrganizationNotificationTemplateController extends Controller
{
    public function index(
        Request $request,
        NotificationTemplateService $templates,
    ): Response {
        $organization = $request->user()->organization;
        $savedTemplates = $organization->notificationTemplates()
            ->get()
            ->keyBy('type');

        return Inertia::render('organization/notifications', [
            'templates' => collect($templates->defaults())
                ->map(function (array $default, string $type) use ($savedTemplates): array {
                    $saved = $savedTemplates->get($type);

                    return [
                        'type' => $type,
                        'label' => $default['label'],
                        'description' => $default['description'],
                        'subject' => $saved === null ? $default['subject'] : $saved->subject,
                        'body' => $saved === null ? $default['body'] : $saved->body,
                    ];
                })
                ->values()
                ->all(),
            'placeholders' => NotificationTemplateService::VARIABLES,
            'permissions' => [
                'manageStaff' => $request->user()->hasOrganizationPermission('manage_staff'),
                'manageDepartments' => $request->user()->hasOrganizationPermission('manage_departments'),
                'manageEventFeatures' => true,
                'viewAnalytics' => $request->user()->hasOrganizationPermission('view_analytics'),
            ],
        ]);
    }

    public function update(
        UpdateNotificationTemplatesRequest $request,
        NotificationTemplateService $templates,
    ): RedirectResponse {
        $organization = $request->user()->organization;

        DB::transaction(function () use ($organization, $request, $templates): void {
            foreach ($request->templates() as $type => $template) {
                $templates->save($organization, $type, $template);
            }
        });

        return back()->with('success', 'Notification templates saved.');
    }
}
