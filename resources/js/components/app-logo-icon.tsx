import { useId, type SVGAttributes } from "react";

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    const clipId = `clip-light-${useId().replaceAll(":", "")}`;

    return (
        <svg
            {...props}
            viewBox="11 6 98 68"
            role="img"
            aria-label="Co-Mission mark: two overlapping circles meeting at a shared goal"
            xmlns="http://www.w3.org/2000/svg"
        >
            <defs>
                <clipPath id={clipId}>
                    <circle cx="45" cy="40" r="28" />
                </clipPath>
            </defs>
            {/* Overlapping lens fill */}
            <circle
                cx="75"
                cy="40"
                r="28"
                fill="#FED7AA"
                clipPath={`url(#${clipId})`}
            />
            {/* Left circle: crisp white to pop on the deep violet sidebar */}
            <circle
                cx="45"
                cy="40"
                r="28"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="9"
            />
            {/* Right circle outer arc: bright warm orange-gold */}
            <path
                d="M75 12 A28 28 0 0 1 75 68"
                fill="none"
                stroke="#FB923C"
                strokeWidth="9"
            />
            {/* Right circle inner arc inside overlap */}
            <circle
                cx="75"
                cy="40"
                r="28"
                fill="none"
                stroke="#F97316"
                strokeWidth="9"
                clipPath={`url(#${clipId})`}
            />
            {/* Center focal dot: deep royal indigo matching the sidebar */}
            <circle cx="60" cy="40" r="6" fill="#2E1065" />
        </svg>
    );
}
