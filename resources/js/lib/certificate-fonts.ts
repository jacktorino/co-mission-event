export type CertificateFont = 'sans' | 'serif' | 'cursive' | 'monospace';

export const certificateFontOptions: Array<{
    value: CertificateFont;
    label: string;
}> = [
    { value: 'sans', label: 'Sans serif' },
    { value: 'serif', label: 'Serif' },
    { value: 'cursive', label: 'Cursive' },
    { value: 'monospace', label: 'Monospace' },
];

export const certificateFontFamilies: Record<CertificateFont, string> = {
    sans: "'Instrument Sans', ui-sans-serif, system-ui, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    cursive: "'Segoe Script', 'Brush Script MT', cursive",
    monospace: "ui-monospace, 'Courier New', monospace",
};
