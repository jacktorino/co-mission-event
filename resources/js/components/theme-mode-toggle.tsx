import { Moon, Sun } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';

export function ThemeModeToggle() {
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const isDark = resolvedAppearance === 'dark';
    const nextAppearance = isDark ? 'light' : 'dark';
    const label = `Switch to ${nextAppearance} mode`;

    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={label}
            aria-pressed={isDark}
            title={label}
            onClick={() => updateAppearance(nextAppearance)}
        >
            {isDark ? <Sun /> : <Moon />}
        </Button>
    );
}
