import type { AccountRole } from '@/types/auth';

const accountRoleLabels: Record<AccountRole, string> = {
    platform_admin: 'Platform admin',
    owner: 'Organization owner',
    admin: 'Organization admin',
    member: 'Organization member',
};

export function getAccountRoleLabel(role: AccountRole): string {
    return accountRoleLabels[role];
}
