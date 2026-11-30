import { useId, type SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    const clipId = `clip-light-${useId().replaceAll(':', '')}`;

    return (
        <svg
            {...props}
            viewBox="17 12 86 56"
            role="img"
            aria-label="Co-Mission mark: two overlapping circles meeting at a shared goal"
            xmlns="http://www.w3.org/2000/svg"
        >
            <defs>
                <clipPath id={clipId}>
                    <circle cx="45" cy="40" r="28" />
                </clipPath>
            </defs>
            <circle
                cx="75"
                cy="40"
                r="28"
                fill="#FDBA74"
                clipPath={`url(#${clipId})`}
            />
            <circle
                cx="45"
                cy="40"
                r="28"
                fill="none"
                stroke="#4338CA"
                strokeWidth="9"
            />
            <path
                d="M75 12 A28 28 0 0 1 75 68"
                fill="none"
                stroke="#EA580C"
                strokeWidth="9"
            />
            <circle
                cx="75"
                cy="40"
                r="28"
                fill="none"
                stroke="#EA580C"
                strokeWidth="9"
                clipPath={`url(#${clipId})`}
            />
            <circle cx="60" cy="40" r="6" fill="#1E1B4B" />
        </svg>
    );
}
