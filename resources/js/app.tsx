import { createInertiaApp } from '@inertiajs/react';
import { Toaster } from '@/components/ui/sonner';
import { GlobalNotificationPoller } from '@/components/global-notification-poller';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import EventManagementLayout from '@/layouts/event-management-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';
const eventManagementPages = new Set([
    'events/notifications',
    'events/modules/index',
    'events/modules/show',
    'events/plan',
    'events/schedule',
    'events/registrations',
    'events/tickets/create',
    'events/payments/index',
    'events/attendees/index',
    'events/attendees/show',
    'events/check-in/index',
    'events/certificates/index',
]);

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
            case name === 'events/show':
            case name === 'registrations/show':
            case name.startsWith('errors/'):
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            case eventManagementPages.has(name):
                return [AppLayout, EventManagementLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                <GlobalNotificationPoller />
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();
