import type { ReactNode } from 'react';
import { SidebarProvider } from '@/components/ui/sidebar';
import type { AppVariant } from '@/types';

type Props = {
    children: ReactNode;
    variant?: AppVariant;
};

export function AppShell({ children, variant = 'sidebar' }: Props) {
    if (variant === 'header') {
        return (
            <div className="flex min-h-screen w-full flex-col">{children}</div>
        );
    }

    return (
        <SidebarProvider
            defaultOpen
            className="h-[100svh] min-h-[100svh] overflow-hidden bg-gradient-to-b from-[#4b2391] via-[#32165f] to-[#21143f]"
        >
            {children}
        </SidebarProvider>
    );
}
