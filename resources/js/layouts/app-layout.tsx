import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import { GlobalNotificationPoller } from '@/components/global-notification-poller';
import { NicaAssistant } from '@/components/nica/nica-assistant';
import { Button } from '@/components/ui/button';
import { Link, router, usePage } from '@inertiajs/react';
import { LogOut } from 'lucide-react';
import demoCenter from '@/routes/platform/demo-center';
import type { BreadcrumbItem } from '@/types';

export default function AppLayout({
    breadcrumbs = [],
    children,
}: {
    breadcrumbs?: BreadcrumbItem[];
    children: React.ReactNode;
}) {
    const { demoMode } = usePage<{ demoMode: { active: boolean; role: string | null; user: { name: string; email: string } | null } }>().props;

    return (
        <>
            <GlobalNotificationPoller />
            {demoMode?.active && demoMode.user && (
                <div className="flex items-center justify-between gap-3 bg-amber-100 px-4 py-2 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100">
                    <span>You are previewing the app as <strong>{demoMode.user.name}</strong> ({demoMode.role?.replaceAll('_', ' ')}).</span>
                    <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" asChild>
                            <Link href={demoCenter.index.url()}>Demo Center</Link>
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => router.post(demoCenter.role.exit.url(), {}, { preserveScroll: true })}>
                            <LogOut className="mr-2 size-4" /> Exit demo role
                        </Button>
                    </div>
                </div>
            )}
            <AppLayoutTemplate breadcrumbs={breadcrumbs}>
                {children}
            </AppLayoutTemplate>
            <NicaAssistant />
        </>
    );
}
