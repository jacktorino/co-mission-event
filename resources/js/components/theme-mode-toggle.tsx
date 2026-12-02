import { Moon, Sun } from 'lucide-react';
import type { MouseEvent } from 'react';

import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';

const transitionDuration = 850;

type ViewTransitionDocument = Document & {
    startViewTransition?: (updateCallback: () => void | Promise<void>) => {
        finished: Promise<void>;
    };
};

function isReducedMotionPreferred(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function setTransitionOrigin(button: HTMLButtonElement): void {
    const { left, top, width, height } = button.getBoundingClientRect();

    document.documentElement.style.setProperty(
        '--theme-transition-x',
        `${left + width / 2}px`,
    );
    document.documentElement.style.setProperty(
        '--theme-transition-y',
        `${top + height / 2}px`,
    );
}

function setTransitionColors(nextAppearance: 'light' | 'dark'): void {
    const isLight = nextAppearance === 'light';

    document.documentElement.style.setProperty(
        '--theme-transition-color',
        isLight ? '#fff8e7' : '#0d1117',
    );
    document.documentElement.style.setProperty(
        '--theme-transition-glow',
        isLight ? 'rgba(255, 220, 150, 0.9)' : 'rgba(163, 113, 247, 0.7)',
    );
    document.documentElement.style.setProperty(
        '--theme-transition-blend-mode',
        isLight ? 'screen' : 'multiply',
    );
}

function clearTransitionStyles(): void {
    document.documentElement.style.removeProperty('--theme-transition-x');
    document.documentElement.style.removeProperty('--theme-transition-y');
    document.documentElement.style.removeProperty('--theme-transition-color');
    document.documentElement.style.removeProperty('--theme-transition-glow');
    document.documentElement.style.removeProperty(
        '--theme-transition-blend-mode',
    );
}

function fallbackThemeTransition(updateAppearance: () => void): void {
    const overlay = document.createElement('div');
    overlay.className = 'theme-transition-fallback';

    document.body.appendChild(overlay);
    updateAppearance();

    requestAnimationFrame(() => overlay.classList.add('is-active'));

    window.setTimeout(() => {
        overlay.remove();
        clearTransitionStyles();
    }, transitionDuration);
}

export function ThemeModeToggle() {
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const isDark = resolvedAppearance === 'dark';
    const nextAppearance = isDark ? 'light' : 'dark';
    const label = `Switch to ${nextAppearance} mode`;

    const handleToggle = (event: MouseEvent<HTMLButtonElement>): void => {
        setTransitionOrigin(event.currentTarget);
        setTransitionColors(nextAppearance);

        if (isReducedMotionPreferred()) {
            updateAppearance(nextAppearance);
            clearTransitionStyles();

            return;
        }

        const transitionDocument = document as ViewTransitionDocument;

        if (!transitionDocument.startViewTransition) {
            fallbackThemeTransition(() => updateAppearance(nextAppearance));

            return;
        }

        const transition = transitionDocument.startViewTransition(() =>
            updateAppearance(nextAppearance),
        );

        void transition.finished.then(
            clearTransitionStyles,
            clearTransitionStyles,
        );
    };

    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={label}
            aria-pressed={isDark}
            title={label}
            onClick={handleToggle}
        >
            {isDark ? <Sun /> : <Moon />}
        </Button>
    );
}
