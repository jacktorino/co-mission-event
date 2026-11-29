import { Link, usePage } from '@inertiajs/react';
import {
    BarChart3,
    Building2,
    CalendarDays,
    CalendarRange,
    House,
    Users,
} from 'lucide-react';

import AppLogoIcon from '@/components/app-logo-icon';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';

import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';

import { dashboard, eventCalendar } from '@/routes';
import {
    analytics as organizationAnalytics,
    index as organizationIndex,
} from '@/routes/organization';
import { index as platformUsersIndex } from '@/routes/platform/users';
import type { NavItem } from '@/types';

const organizationNavItems: NavItem[] = [
    {
        title: 'Home',
        href: dashboard(),
        icon: House,
    },
    {
        title: 'Events',
        href: '/my-events',
        icon: CalendarDays,
    },
    {
        title: 'Calendar',
        href: eventCalendar(),
        icon: CalendarRange,
    },
    {
        title: 'Organization',
        href: organizationIndex(),
        icon: Building2,
    },
    {
        title: 'Analytics',
        href: organizationAnalytics(),
        icon: BarChart3,
    },
];

export function AppSidebar() {
    const { auth } = usePage().props;
    const hasOrganization = auth.user.organization_id !== null;
    const isPlatformAdmin = auth.user.is_platform_admin;
    const mainNavItems: NavItem[] = [
        ...(hasOrganization ? organizationNavItems : []),
        ...(isPlatformAdmin
            ? [
                  {
                      title: 'Users',
                      href: platformUsersIndex(),
                      icon: Users,
                  },
              ]
            : []),
    ];
    const homeHref =
        isPlatformAdmin && !hasOrganization
            ? platformUsersIndex()
            : dashboard();

    return (
        <Sidebar
            collapsible="none"
            className="h-svh shrink-0 bg-green-50 text-green-900 md:w-[88px] dark:bg-zinc-950 dark:text-zinc-100 [&>[data-sidebar=sidebar]]:bg-green-50 dark:[&>[data-sidebar=sidebar]]:bg-zinc-950"
        >
            <SidebarHeader className="items-center px-2 py-5">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="default"
                            asChild
                            className="mx-auto h-11 w-11 flex-none justify-center rounded-xl text-green-700 hover:bg-green-100 dark:text-green-300 dark:hover:bg-zinc-800"
                        >
                            <Link
                                href={homeHref}
                                prefetch
                                aria-label={
                                    isPlatformAdmin && !hasOrganization
                                        ? 'Platform users'
                                        : 'Home'
                                }
                            >
                                <AppLogoIcon className="size-11 fill-current" />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            {/* Main Navigation */}
            <SidebarContent className="px-1 pt-3">
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter className="mt-auto items-center px-2 pb-5">
                <NavUser compact />
            </SidebarFooter>
        </Sidebar>
    );
}
