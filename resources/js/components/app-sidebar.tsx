import { Link, usePage } from "@inertiajs/react";
import {
    BarChart3,
    Bot,
    Building2,
    CalendarDays,
    CalendarRange,
    Clapperboard,
    House,
    Users,
} from "lucide-react";

import AppLogoIcon from "@/components/app-logo-icon";
import { NavMain } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";
import { useCurrentUrl } from "@/hooks/use-current-url";

import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar";

import { dashboard, eventCalendar } from "@/routes";
import {
    analytics as organizationAnalytics,
    index as organizationIndex,
} from "@/routes/organization";
import { index as platformUsersIndex } from "@/routes/platform/users";
import { index as platformNicaIndex } from "@/routes/platform/nica";
import { index as platformDemoCenterIndex } from "@/routes/platform/demo-center";
import type { NavItem } from "@/types";

type AppSidebarPageProps = {
    auth: {
        user: {
            organization_id: number | null;
            is_platform_admin: boolean;
        };
    };
    notificationCounts?: {
        pending_payments: number;
        pending_registrations: number;
    };
};

const organizationNavItems: NavItem[] = [
    {
        title: "Home",
        href: dashboard(),
        icon: House,
    },
    {
        title: "Events",
        href: "/my-events",
        icon: CalendarDays,
    },
    {
        title: "Calendar",
        href: eventCalendar(),
        icon: CalendarRange,
    },
    {
        title: "Organization",
        href: organizationIndex(),
        icon: Building2,
    },
    {
        title: "Analytics",
        href: organizationAnalytics(),
        icon: BarChart3,
    },
];

export function AppSidebar() {
    const { auth, notificationCounts } = usePage<AppSidebarPageProps>().props;
    const { currentUrl } = useCurrentUrl();
    const hasOrganization = auth.user.organization_id !== null;
    const isPlatformAdmin = auth.user.is_platform_admin;
    const pendingNotificationCount =
        (notificationCounts?.pending_payments ?? 0) +
        (notificationCounts?.pending_registrations ?? 0);
    const isAnalyticsRoute = currentUrl.startsWith("/organization/analytics");
    const mainNavItems: NavItem[] = [
        ...(hasOrganization
            ? organizationNavItems.map((item) =>
                  item.title === "Events"
                      ? {
                            ...item,
                            badge: pendingNotificationCount,
                            ...(currentUrl.startsWith("/events/")
                                ? { isActive: true }
                                : {}),
                        }
                      : item.title === "Organization"
                        ? {
                              ...item,
                              isActive:
                                  currentUrl.startsWith("/organization") &&
                                  !isAnalyticsRoute,
                          }
                        : item.title === "Analytics"
                          ? { ...item, isActive: isAnalyticsRoute }
                          : item,
              )
            : []),
        ...(isPlatformAdmin
            ? [
                  {
                      title: "Hackathon Demo Center",
                      href: platformDemoCenterIndex(),
                      icon: Clapperboard,
                  },
                  {
                      title: "Users",
                      href: platformUsersIndex(),
                      icon: Users,
                  },
                  {
                      title: "Nica",
                      href: platformNicaIndex(),
                      icon: Bot,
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
            className="h-svh shrink-0 bg-gradient-to-b from-[#4b2391] via-[#32165f] to-[#21143f] text-white md:w-[88px] [&>[data-sidebar=sidebar]]:bg-transparent"
        >
            <SidebarHeader className="items-center px-2 py-5">
                <Link
                    href={homeHref}
                    prefetch
                    aria-label={
                        isPlatformAdmin && !hasOrganization
                            ? "Platform users"
                            : "Home"
                    }
                    className="flex h-13 w-16 items-center justify-center rounded-xl p-1.5 text-white transition-colors hover:bg-white/10"
                >
                    <AppLogoIcon className="h-full w-full object-contain" />
                </Link>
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
