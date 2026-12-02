import { usePage } from '@inertiajs/react';
import { Menu } from 'lucide-react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useSidebar } from '@/components/ui/sidebar';
import { ThemeModeToggle } from '@/components/theme-mode-toggle';
import { getAccountRoleLabel } from '@/lib/account-role';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { accountRole, organizationName } = usePage().props;
    const { isMobile, setOpenMobile } = useSidebar();

    return (
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-sidebar-border/50 px-6 md:px-4">
            {isMobile && (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="-ml-2 size-9 shrink-0"
                    aria-label="Open navigation menu"
                    onClick={() => setOpenMobile(true)}
                >
                    <Menu aria-hidden="true" />
                </Button>
            )}
            <div className="flex min-w-0 items-center gap-3">
                {organizationName && (
                    <span className="max-w-[50vw] truncate text-sm font-semibold text-foreground sm:max-w-xs">
                        {organizationName}
                    </span>
                )}
                {accountRole && (
                    <Badge variant="outline" className="hidden sm:inline-flex">
                        {getAccountRoleLabel(accountRole)}
                    </Badge>
                )}
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>
            <div className="ml-auto shrink-0">
                <ThemeModeToggle />
            </div>
        </header>
    );
}
