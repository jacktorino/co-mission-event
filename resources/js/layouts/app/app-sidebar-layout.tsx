import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent
                variant="sidebar"
                className="h-[100svh] min-h-[100svh] min-w-0 overflow-hidden bg-transparent py-2 pr-2 pl-0"
            >
                <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col rounded-2xl bg-background shadow-sm">
                    <AppSidebarHeader breadcrumbs={breadcrumbs} />
                    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto pr-2 [scrollbar-gutter:stable]">
                        {children}
                    </div>
                </div>
            </AppContent>
        </AppShell>
    );
}
