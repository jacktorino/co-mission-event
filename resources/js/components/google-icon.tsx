import type { SVGAttributes } from 'react';

export default function GoogleIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
            <path
                fill="#4285F4"
                d="M21.35 12.27c0-.72-.06-1.41-.18-2.07H12v3.92h5.23a4.47 4.47 0 0 1-1.94 2.93v2.44h3.14c1.84-1.69 2.92-4.18 2.92-7.22Z"
            />
            <path
                fill="#34A853"
                d="M12 21.72c2.63 0 4.84-.87 6.45-2.35l-3.14-2.44c-.87.58-1.98.92-3.31.92-2.54 0-4.7-1.72-5.47-4.03H3.28v2.52A9.74 9.74 0 0 0 12 21.72Z"
            />
            <path
                fill="#FBBC05"
                d="M6.53 13.82a5.86 5.86 0 0 1 0-3.64V7.66H3.28a9.76 9.76 0 0 0 0 8.68l3.25-2.52Z"
            />
            <path
                fill="#EA4335"
                d="M12 6.15c1.43 0 2.72.49 3.73 1.46l2.8-2.8C16.84 3.24 14.63 2.28 12 2.28a9.74 9.74 0 0 0-8.72 5.38l3.25 2.52C7.3 7.87 9.46 6.15 12 6.15Z"
            />
        </svg>
    );
}
