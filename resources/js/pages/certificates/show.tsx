import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import {
    certificateFontFamilies,
    type CertificateFont,
} from '@/lib/certificate-fonts';

type CertificateDetails = {
    identifier: string;
    issued_at: string;
    event_title: string;
    event_date: string;
    recipient_name: string;
    template: 'classic' | 'modern' | 'minimal';
    title: string;
    message: string;
    signer_name: string | null;
    signer_title: string | null;
    accent_color: string;
    title_font: CertificateFont;
    name_font: CertificateFont;
    body_font: CertificateFont;
    signer_font: CertificateFont;
    background_image_url: string | null;
    signature_image_url: string | null;
    background_color: string;
    elements: CertificateElement[];
    verification_url: string;
};

type CertificateElement = {
    id: string;
    type: 'text' | 'shape' | 'image';
    content?: string;
    src?: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    zIndex: number;
    shape?: string;
    style?: {
        fontFamily?: CertificateFont;
        fontSize?: number;
        color?: string;
        fontWeight?: 'normal' | 'bold';
        fontStyle?: 'normal' | 'italic';
        textDecoration?: 'none' | 'underline';
        textAlign?: 'left' | 'center' | 'right';
        letterSpacing?: number;
        lineHeight?: number;
        fill?: string;
        borderColor?: string;
        borderWidth?: number;
        opacity?: number;
    };
};

function CertificateCanvasElement({ element }: { element: CertificateElement }) {
    const style = element.style ?? {};
    const wrapperStyle = {
        left: `${element.x / 10}%`,
        top: `${element.y / 7.07}%`,
        width: `${element.width / 10}%`,
        height: `${element.height / 7.07}%`,
        zIndex: element.zIndex,
        transform: `rotate(${element.rotation}deg)`,
        opacity: style.opacity ?? 1,
    };
    const contentStyle = {
        color: style.color,
        backgroundColor: style.fill,
        borderColor: style.borderColor,
        borderWidth: style.borderWidth,
        fontFamily: style.fontFamily
            ? certificateFontFamilies[style.fontFamily]
            : undefined,
        fontSize: style.fontSize ? `${style.fontSize}px` : undefined,
        fontWeight: style.fontWeight,
        fontStyle: style.fontStyle,
        textDecoration: style.textDecoration,
        textAlign: style.textAlign,
        letterSpacing: style.letterSpacing
            ? `${style.letterSpacing}px`
            : undefined,
        lineHeight: style.lineHeight,
    };

    return (
        <div className="absolute overflow-hidden" style={wrapperStyle}>
            {element.type === 'text' && (
                <div className="h-full w-full whitespace-pre-wrap p-1" style={contentStyle}>
                    {element.content}
                </div>
            )}
            {element.type === 'image' && element.src && (
                <img src={element.src} alt="" className="size-full object-contain" />
            )}
            {element.type === 'shape' && element.shape === 'line' && (
                <div className="absolute inset-x-0 top-1/2 border-t" style={{ borderColor: style.borderColor, borderWidth: style.borderWidth ?? 2 }} />
            )}
            {element.type === 'shape' && element.shape !== 'line' && (
                <div
                    className={`size-full border ${element.shape === 'circle' || element.shape === 'badge' ? 'rounded-full' : 'rounded-sm'}`}
                    style={contentStyle}
                />
            )}
        </div>
    );
}

const printPaperSizes = [
    {
        value: 'a4',
        label: 'A4 landscape',
        cssSize: 'A4 landscape',
        width: '297mm',
        height: '210mm',
    },
    {
        value: 'letter',
        label: 'US Letter landscape',
        cssSize: 'Letter landscape',
        width: '279.4mm',
        height: '215.9mm',
    },
    {
        value: 'legal',
        label: 'US Legal landscape',
        cssSize: 'Legal landscape',
        width: '355.6mm',
        height: '215.9mm',
    },
] as const;

export default function CertificateShow({
    certificate,
}: {
    certificate: CertificateDetails;
}) {
    const [paperSize, setPaperSize] = useState<(typeof printPaperSizes)[number]['value']>('a4');
    const selectedPaperSize = printPaperSizes.find(
        (size) => size.value === paperSize,
    ) ?? printPaperSizes[0];

    return (
        <>
            <Head
                title={`${certificate.title} · ${certificate.recipient_name}`}
            />
            <main className="mx-auto grid min-h-screen w-full max-w-5xl content-center gap-6 px-4 py-8">
                <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                    <div>
                        <p className="font-semibold">Verified certificate</p>
                        <p className="text-sm text-muted-foreground">
                            ID: {certificate.identifier}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-end gap-2">
                        <Button variant="outline" asChild>
                            <a href={certificate.verification_url}>
                                Verification link
                            </a>
                        </Button>
                        <label className="grid gap-1 text-xs text-muted-foreground">
                            Paper size
                            <select
                                value={paperSize}
                                onChange={(change) =>
                                    setPaperSize(
                                        change.target.value as typeof paperSize,
                                    )
                                }
                                className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
                            >
                                {printPaperSizes.map((size) => (
                                    <option key={size.value} value={size.value}>
                                        {size.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <Button onClick={() => window.print()}>
                            Download / print certificate
                        </Button>
                    </div>
                </div>
                <article
                    id="certificate-print"
                    className={`relative grid min-h-[32rem] place-content-center justify-items-center gap-5 overflow-hidden border-4 bg-white px-8 py-12 text-center text-zinc-900 shadow-lg print:min-h-0 print:shadow-none ${certificate.template === 'minimal' ? 'border-transparent' : ''}`}
                    style={{
                        borderColor:
                            certificate.template === 'minimal'
                                ? 'transparent'
                                : certificate.accent_color,
                        backgroundImage: certificate.background_image_url
                            ? `url(${certificate.background_image_url})`
                            : undefined,
                        backgroundColor: certificate.background_color,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                    }}
                >
                    {certificate.background_image_url && (
                        <div className="absolute inset-0 bg-white/75" />
                    )}
                    {certificate.template === 'modern' && (
                        <div
                            className="absolute inset-x-0 top-0 h-4"
                            style={{
                                backgroundColor: certificate.accent_color,
                            }}
                        />
                    )}
                    {certificate.elements.length > 0 && (
                        <div className="absolute inset-0">
                            {certificate.elements.map((element) => (
                                <CertificateCanvasElement key={element.id} element={element} />
                            ))}
                        </div>
                    )}
                    <div className={`relative z-10 grid justify-items-center gap-5 ${certificate.elements.length > 0 ? 'invisible' : ''}`}>
                        <p
                            id="certificate-event-title"
                            className="text-xs font-semibold tracking-[0.3em] text-zinc-500 uppercase"
                            style={{
                                fontFamily:
                                    certificateFontFamilies[
                                        certificate.title_font
                                    ],
                            }}
                        >
                            {certificate.event_title}
                        </p>
                        <h1
                            id="certificate-heading"
                            className="text-3xl font-bold sm:text-4xl"
                            style={{
                                color: certificate.accent_color,
                                fontFamily:
                                    certificateFontFamilies[
                                        certificate.title_font
                                    ],
                            }}
                        >
                            {certificate.title}
                        </h1>
                        <p
                            id="certificate-presented-label"
                            className="text-sm text-zinc-600"
                            style={{
                                fontFamily:
                                    certificateFontFamilies[
                                        certificate.body_font
                                    ],
                            }}
                        >
                            This certificate is presented to
                        </p>
                        <p
                            id="certificate-recipient"
                            className="text-4xl font-semibold sm:text-5xl"
                            style={{
                                fontFamily:
                                    certificateFontFamilies[
                                        certificate.name_font
                                    ],
                            }}
                        >
                            {certificate.recipient_name}
                        </p>
                        <p
                            id="certificate-message"
                            className="max-w-2xl text-base leading-relaxed text-zinc-700"
                            style={{
                                fontFamily:
                                    certificateFontFamilies[
                                        certificate.body_font
                                    ],
                            }}
                        >
                            {certificate.message}{' '}
                            <span className="font-semibold">
                                {certificate.event_title}
                            </span>{' '}
                            on{' '}
                            {new Intl.DateTimeFormat(undefined, {
                                dateStyle: 'long',
                                timeZone: 'UTC',
                            }).format(
                                new Date(`${certificate.event_date}T00:00:00Z`),
                            )}
                            .
                        </p>
                        <div
                            id="certificate-signer"
                            className="mt-4 flex min-w-56 flex-col items-center border-t border-zinc-400 pt-3"
                            style={{
                                fontFamily:
                                    certificateFontFamilies[
                                        certificate.signer_font
                                    ],
                            }}
                        >
                            {certificate.signature_image_url && (
                                <img
                                    src={certificate.signature_image_url}
                                    alt="Electronic signature"
                                    className="mb-1 h-16 max-w-48 object-contain"
                                />
                            )}
                            <p className="font-semibold">
                                {certificate.signer_name || 'Event Organizer'}
                            </p>
                            <p className="text-sm text-zinc-600">
                                {certificate.signer_title || 'Organizer'}
                            </p>
                        </div>
                    </div>
                    <footer
                        id="certificate-footer"
                        className="relative z-10 flex flex-wrap justify-center gap-x-5 text-xs text-zinc-700"
                        style={{
                            fontFamily:
                                certificateFontFamilies[certificate.body_font],
                        }}
                    >
                        <span>Certificate ID: {certificate.identifier}</span>
                        <span>
                            Issued{' '}
                            {new Intl.DateTimeFormat(undefined, {
                                dateStyle: 'medium',
                            }).format(new Date(certificate.issued_at))}
                        </span>
                    </footer>
                </article>
                <p className="text-center text-sm text-muted-foreground print:hidden">
                    This certificate ID is valid. Share this page to verify its
                    authenticity.
                </p>
                <Link
                    href="/"
                    className="text-center text-sm text-primary hover:underline print:hidden"
                >
                    Return to events
                </Link>
            </main>
            <style>{`
                @media print {
                    @page {
                        size: ${selectedPaperSize.cssSize};
                        margin: 0;
                    }

                    html,
                    body {
                        width: ${selectedPaperSize.width} !important;
                        height: ${selectedPaperSize.height} !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        overflow: hidden !important;
                        background: #fff !important;
                    }

                    body * {
                        visibility: hidden !important;
                    }

                    #certificate-print,
                    #certificate-print * {
                        visibility: visible !important;
                    }

                    #certificate-print {
                        position: fixed !important;
                        inset: 0 !important;
                        box-sizing: border-box !important;
                        width: ${selectedPaperSize.width} !important;
                        height: ${selectedPaperSize.height} !important;
                        margin: 0 !important;
                        padding: 12mm !important;
                        overflow: hidden !important;
                        border-radius: 0 !important;
                        box-shadow: none !important;
                        break-inside: avoid !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }

                    #certificate-print > div.relative.z-10 {
                        width: 100% !important;
                        gap: 7mm !important;
                    }

                    #certificate-event-title {
                        font-size: 13pt !important;
                    }

                    #certificate-heading {
                        font-size: 38pt !important;
                        line-height: 1.12 !important;
                    }

                    #certificate-presented-label {
                        font-size: 15pt !important;
                    }

                    #certificate-recipient {
                        font-size: 48pt !important;
                        line-height: 1.1 !important;
                    }

                    #certificate-message {
                        max-width: 245mm !important;
                        font-size: 18pt !important;
                        line-height: 1.35 !important;
                    }

                    #certificate-signer {
                        min-width: 72mm !important;
                        margin-top: 2mm !important;
                        padding-top: 3mm !important;
                        font-size: 16pt !important;
                    }

                    #certificate-signer img {
                        height: 24mm !important;
                        max-width: 65mm !important;
                    }

                    #certificate-footer {
                        gap: 5mm !important;
                        font-size: 10pt !important;
                    }
                }
            `}</style>
        </>
    );
}
