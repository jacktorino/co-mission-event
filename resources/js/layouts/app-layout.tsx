import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import { GlobalNotificationPoller } from '@/components/global-notification-poller';
import type { BreadcrumbItem } from '@/types';

export default function AppLayout({
    breadcrumbs = [],
    children,
}: {
    breadcrumbs?: BreadcrumbItem[];
    children: React.ReactNode;
}) {
    return (
        <>
            <GlobalNotificationPoller />
            <AppLayoutTemplate breadcrumbs={breadcrumbs}>
                {children}
            </AppLayoutTemplate>
        </>
    );
}
