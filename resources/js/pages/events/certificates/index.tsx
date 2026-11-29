import { useEffect, useState, type FormEvent } from "react";
import { Head, router, useForm } from "@inertiajs/react";
import {
    generate as generateCertificates,
    update as updateCertificateDesign,
} from "@/actions/App/Http/Controllers/EventCertificateController";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    certificateFontFamilies,
    certificateFontOptions,
    type CertificateFont,
} from "@/lib/certificate-fonts";

type CertificateDesign = {
    enabled: boolean;
    template: "classic" | "modern" | "minimal";
    title: string;
    message: string;
    signer_name: string;
    signer_title: string;
    accent_color: string;
    title_font: CertificateFont;
    name_font: CertificateFont;
    body_font: CertificateFont;
    signer_font: CertificateFont;
    background_image_url: string | null;
    signature_image_url: string | null;
};

type CertificateDesignForm = CertificateDesign & {
    background_image: File | null;
    signature_image: File | null;
    remove_background_image: boolean;
    remove_signature_image: boolean;
};

function CertificateFontSelect({
    id,
    label,
    value,
    onChange,
}: {
    id: string;
    label: string;
    value: CertificateFont;
    onChange: (font: CertificateFont) => void;
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <select
                id={id}
                value={value}
                onChange={(change) =>
                    onChange(change.target.value as CertificateFont)
                }
                className="h-9 rounded-md border bg-background px-3 text-sm"
            >
                {certificateFontOptions.map((font) => (
                    <option key={font.value} value={font.value}>
                        {font.label}
                    </option>
                ))}
            </select>
        </div>
    );
}

type IssuedCertificate = {
    id: number;
    identifier: string;
    issued_at: string;
    name: string;
    url: string;
};

export default function EventCertificates({
    event,
    design,
    eligibleCount,
    issuedCount,
    certificates,
}: {
    eventNavigation: {
        id: number;
        title: string;
        status: "draft" | "published" | "archived";
        can_edit: boolean;
        can_manage_registrations: boolean;
        can_manage_attendees: boolean;
        can_manage_schedule: boolean;
        can_manage_tickets: boolean;
        can_check_in: boolean;
    };
    event: { id: number; title: string };
    design: CertificateDesign;
    eligibleCount: number;
    issuedCount: number;
    certificates: IssuedCertificate[];
}) {
    const form = useForm<CertificateDesignForm>({
        ...design,
        background_image: null,
        signature_image: null,
        remove_background_image: false,
        remove_signature_image: false,
    });
    const [backgroundPreview, setBackgroundPreview] = useState<string | null>(
        design.background_image_url,
    );
    const [signaturePreview, setSignaturePreview] = useState<string | null>(
        design.signature_image_url,
    );
    const canIssueCertificates = design.enabled && form.data.enabled;

    useEffect(() => {
        if (form.data.background_image === null) {
            setBackgroundPreview(
                form.data.remove_background_image
                    ? null
                    : form.data.background_image_url,
            );
            return;
        }

        const imageUrl = URL.createObjectURL(form.data.background_image);
        setBackgroundPreview(imageUrl);

        return () => URL.revokeObjectURL(imageUrl);
    }, [
        form.data.background_image,
        form.data.background_image_url,
        form.data.remove_background_image,
    ]);

    useEffect(() => {
        if (form.data.signature_image === null) {
            setSignaturePreview(
                form.data.remove_signature_image
                    ? null
                    : form.data.signature_image_url,
            );
            return;
        }

        const imageUrl = URL.createObjectURL(form.data.signature_image);
        setSignaturePreview(imageUrl);

        return () => URL.revokeObjectURL(imageUrl);
    }, [
        form.data.signature_image,
        form.data.signature_image_url,
        form.data.remove_signature_image,
    ]);

    function saveDesign(eventTarget: FormEvent<HTMLFormElement>): void {
        eventTarget.preventDefault();
        form.put(updateCertificateDesign.url(event.id), {
            preserveScroll: true,
        });
    }

    return (
        <>
            <Head title={`Certificates · ${event.title}`} />
            <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-10">
                <header className="space-y-2">
                    <h1 className="text-3xl font-bold tracking-tight">
                        Certificates
                    </h1>
                    <p className="max-w-2xl text-muted-foreground">
                        Design attendance certificates, issue them to checked-in
                        attendees, and share each public verification link.
                    </p>
                </header>

                <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.9fr)]">
                    <form
                        onSubmit={saveDesign}
                        className="grid gap-5 rounded-xl border p-5"
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h2 className="text-lg font-semibold">
                                    Certificate design
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Choose a layout, add your own artwork, and
                                    customize the wording and signature.
                                </p>
                            </div>
                            <label className="flex shrink-0 items-center gap-2 text-sm font-medium">
                                <input
                                    type="checkbox"
                                    checked={form.data.enabled}
                                    onChange={(change) =>
                                        form.setData(
                                            "enabled",
                                            change.target.checked,
                                        )
                                    }
                                    className="size-4 accent-primary"
                                />
                                Enabled
                            </label>
                        </div>

                        <fieldset className="grid gap-2">
                            <legend className="text-sm font-medium">
                                Template
                            </legend>
                            <div className="grid gap-2 sm:grid-cols-3">
                                {(
                                    ["classic", "modern", "minimal"] as const
                                ).map((template) => (
                                    <button
                                        key={template}
                                        type="button"
                                        onClick={() =>
                                            form.setData("template", template)
                                        }
                                        className={`rounded-lg border px-3 py-3 text-left text-sm capitalize ${form.data.template === template ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/60"}`}
                                    >
                                        <span className="font-semibold">
                                            {template}
                                        </span>
                                        <span className="mt-1 block text-xs text-muted-foreground">
                                            {template === "classic"
                                                ? "Framed and formal"
                                                : template === "modern"
                                                  ? "Bold color band"
                                                  : "Clean and simple"}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </fieldset>

                        <div className="grid gap-2">
                            <Label htmlFor="certificate-title">
                                Certificate heading
                            </Label>
                            <Input
                                id="certificate-title"
                                value={form.data.title}
                                maxLength={120}
                                onChange={(change) =>
                                    form.setData("title", change.target.value)
                                }
                                required
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="certificate-message">
                                Award wording
                            </Label>
                            <textarea
                                id="certificate-message"
                                value={form.data.message}
                                maxLength={500}
                                rows={3}
                                onChange={(change) =>
                                    form.setData("message", change.target.value)
                                }
                                className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring"
                            />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="signer-name">Signer name</Label>
                                <Input
                                    id="signer-name"
                                    value={form.data.signer_name}
                                    maxLength={120}
                                    onChange={(change) =>
                                        form.setData(
                                            "signer_name",
                                            change.target.value,
                                        )
                                    }
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="signer-title">
                                    Signer title
                                </Label>
                                <Input
                                    id="signer-title"
                                    value={form.data.signer_title}
                                    maxLength={120}
                                    onChange={(change) =>
                                        form.setData(
                                            "signer_title",
                                            change.target.value,
                                        )
                                    }
                                />
                            </div>
                        </div>
                        <fieldset className="grid gap-4 rounded-lg border p-4">
                            <legend className="px-1 text-sm font-medium">
                                Certificate fonts
                            </legend>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <CertificateFontSelect
                                    id="certificate-title-font"
                                    label="Heading font"
                                    value={form.data.title_font}
                                    onChange={(font) =>
                                        form.setData("title_font", font)
                                    }
                                />
                                <CertificateFontSelect
                                    id="certificate-name-font"
                                    label="Recipient name font"
                                    value={form.data.name_font}
                                    onChange={(font) =>
                                        form.setData("name_font", font)
                                    }
                                />
                                <CertificateFontSelect
                                    id="certificate-body-font"
                                    label="Award text font"
                                    value={form.data.body_font}
                                    onChange={(font) =>
                                        form.setData("body_font", font)
                                    }
                                />
                                <CertificateFontSelect
                                    id="certificate-signer-font"
                                    label="Signer font"
                                    value={form.data.signer_font}
                                    onChange={(font) =>
                                        form.setData("signer_font", font)
                                    }
                                />
                            </div>
                        </fieldset>

                        <fieldset className="grid gap-4 rounded-lg border p-4">
                            <legend className="px-1 text-sm font-medium">
                                Certificate artwork
                            </legend>
                            <div className="grid gap-2">
                                <Label htmlFor="certificate-background">
                                    Background design
                                </Label>
                                <input
                                    id="certificate-background"
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={(change) => {
                                        form.setData(
                                            "background_image",
                                            change.target.files?.[0] ?? null,
                                        );
                                        form.setData(
                                            "remove_background_image",
                                            false,
                                        );
                                    }}
                                    className="w-full rounded-md border bg-background px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1"
                                />
                                <p className="text-xs text-muted-foreground">
                                    Upload a landscape PNG, JPG, or WebP image
                                    up to 5 MB.
                                </p>
                                {backgroundPreview && (
                                    <label className="flex items-center gap-2 text-sm">
                                        <input
                                            type="checkbox"
                                            checked={
                                                form.data
                                                    .remove_background_image
                                            }
                                            onChange={(change) => {
                                                form.setData(
                                                    "remove_background_image",
                                                    change.target.checked,
                                                );
                                                if (change.target.checked) {
                                                    form.setData(
                                                        "background_image",
                                                        null,
                                                    );
                                                }
                                            }}
                                            className="size-4 accent-primary"
                                        />
                                        Remove background artwork
                                    </label>
                                )}
                                {form.errors.background_image && (
                                    <p
                                        role="alert"
                                        className="text-sm text-destructive"
                                    >
                                        {form.errors.background_image}
                                    </p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="certificate-signature">
                                    Electronic signature image
                                </Label>
                                <input
                                    id="certificate-signature"
                                    type="file"
                                    accept="image/png,image/webp"
                                    onChange={(change) => {
                                        form.setData(
                                            "signature_image",
                                            change.target.files?.[0] ?? null,
                                        );
                                        form.setData(
                                            "remove_signature_image",
                                            false,
                                        );
                                    }}
                                    className="w-full rounded-md border bg-background px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1"
                                />
                                <p className="text-xs text-muted-foreground">
                                    Transparent PNG or WebP works best, up to 2
                                    MB.
                                </p>
                                {signaturePreview && (
                                    <label className="flex items-center gap-2 text-sm">
                                        <input
                                            type="checkbox"
                                            checked={
                                                form.data.remove_signature_image
                                            }
                                            onChange={(change) => {
                                                form.setData(
                                                    "remove_signature_image",
                                                    change.target.checked,
                                                );
                                                if (change.target.checked) {
                                                    form.setData(
                                                        "signature_image",
                                                        null,
                                                    );
                                                }
                                            }}
                                            className="size-4 accent-primary"
                                        />
                                        Remove signature image
                                    </label>
                                )}
                                {form.errors.signature_image && (
                                    <p
                                        role="alert"
                                        className="text-sm text-destructive"
                                    >
                                        {form.errors.signature_image}
                                    </p>
                                )}
                            </div>
                        </fieldset>

                        <div className="grid gap-2">
                            <Label htmlFor="accent-color">Accent color</Label>
                            <div className="flex items-center gap-3">
                                <input
                                    id="accent-color"
                                    type="color"
                                    value={form.data.accent_color}
                                    onChange={(change) =>
                                        form.setData(
                                            "accent_color",
                                            change.target.value,
                                        )
                                    }
                                    className="size-10 cursor-pointer rounded border bg-transparent p-1"
                                />
                                <span className="text-sm text-muted-foreground">
                                    {form.data.accent_color}
                                </span>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? "Saving…" : "Save design"}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={!canIssueCertificates}
                                onClick={() =>
                                    router.post(
                                        generateCertificates.url(event.id),
                                        {},
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Issue to {eligibleCount} eligible attendees
                            </Button>
                        </div>
                        {!design.enabled && (
                            <p className="text-sm text-muted-foreground">
                                Enable certificates and save the design before
                                issuing them.
                            </p>
                        )}
                        {form.errors.title && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {form.errors.title}
                            </p>
                        )}
                        {form.errors.accent_color && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {form.errors.accent_color}
                            </p>
                        )}
                    </form>

                    <section className="space-y-4">
                        <div>
                            <h2 className="text-lg font-semibold">Preview</h2>
                            <p className="text-sm text-muted-foreground">
                                Print-ready layout with sample recipient
                                details.
                            </p>
                        </div>
                        <div
                            className={`relative flex min-h-80 flex-col items-center justify-center gap-4 overflow-hidden border-4 bg-cover bg-center p-8 text-center shadow-sm ${form.data.template === "minimal" ? "border-transparent" : "rounded-sm"}`}
                            style={{
                                borderColor:
                                    form.data.template === "minimal"
                                        ? "transparent"
                                        : form.data.accent_color,
                                backgroundImage: backgroundPreview
                                    ? `url(${backgroundPreview})`
                                    : undefined,
                            }}
                        >
                            {backgroundPreview && (
                                <div className="absolute inset-0 bg-white/75" />
                            )}
                            {form.data.template === "modern" && (
                                <div
                                    className="absolute inset-x-0 top-0 z-10 h-3"
                                    style={{
                                        backgroundColor: form.data.accent_color,
                                    }}
                                />
                            )}
                            <div className="relative z-10 flex flex-col items-center gap-4">
                                <p
                                    className="text-xs font-semibold tracking-[0.25em] text-muted-foreground uppercase"
                                    style={{
                                        fontFamily:
                                            certificateFontFamilies[
                                                form.data.title_font
                                            ],
                                    }}
                                >
                                    {event.title}
                                </p>
                                <h3
                                    className="text-2xl font-bold"
                                    style={{
                                        color: form.data.accent_color,
                                        fontFamily:
                                            certificateFontFamilies[
                                                form.data.title_font
                                            ],
                                    }}
                                >
                                    {form.data.title || "Certificate heading"}
                                </h3>
                                <p
                                    className="text-sm text-muted-foreground"
                                    style={{
                                        fontFamily:
                                            certificateFontFamilies[
                                                form.data.body_font
                                            ],
                                    }}
                                >
                                    This certificate is presented to
                                </p>
                                <p
                                    className="text-2xl font-semibold"
                                    style={{
                                        fontFamily:
                                            certificateFontFamilies[
                                                form.data.name_font
                                            ],
                                    }}
                                >
                                    Alex Morgan
                                </p>
                                <p
                                    className="max-w-sm text-sm leading-relaxed"
                                    style={{
                                        fontFamily:
                                            certificateFontFamilies[
                                                form.data.body_font
                                            ],
                                    }}
                                >
                                    {form.data.message || "Award wording"}{" "}
                                    {event.title}.
                                </p>
                                <div
                                    className="mt-3 flex min-w-40 flex-col items-center border-t pt-2 text-sm"
                                    style={{
                                        fontFamily:
                                            certificateFontFamilies[
                                                form.data.signer_font
                                            ],
                                    }}
                                >
                                    {signaturePreview && (
                                        <img
                                            src={signaturePreview}
                                            alt="Electronic signature preview"
                                            className="mb-1 h-12 max-w-36 object-contain"
                                        />
                                    )}
                                    <p className="font-medium">
                                        {form.data.signer_name ||
                                            "Organizer name"}
                                    </p>
                                    <p className="text-muted-foreground">
                                        {form.data.signer_title ||
                                            "Event organizer"}
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-lg border p-4">
                                <p className="text-sm text-muted-foreground">
                                    Eligible attendees
                                </p>
                                <p className="text-2xl font-semibold">
                                    {eligibleCount}
                                </p>
                            </div>
                            <div className="rounded-lg border p-4">
                                <p className="text-sm text-muted-foreground">
                                    Issued certificates
                                </p>
                                <p className="text-2xl font-semibold">
                                    {issuedCount}
                                </p>
                            </div>
                        </div>
                    </section>
                </div>

                <section className="space-y-4">
                    <div>
                        <h2 className="text-lg font-semibold">
                            Issued certificates
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Each certificate has a unique ID and a public
                            verification page.
                        </p>
                    </div>
                    {certificates.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                            No certificates have been issued yet.
                        </div>
                    ) : (
                        <div className="overflow-x-auto rounded-xl border">
                            <table className="w-full min-w-[36rem] text-left text-sm">
                                <thead className="bg-muted/50 text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">
                                            Recipient
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Certificate ID
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Issued
                                        </th>
                                        <th className="px-4 py-3" />
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {certificates.map((certificate) => (
                                        <tr key={certificate.id}>
                                            <td className="px-4 py-3 font-medium">
                                                {certificate.name}
                                            </td>
                                            <td className="px-4 py-3 font-mono text-xs">
                                                {certificate.identifier}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {new Intl.DateTimeFormat(
                                                    undefined,
                                                    { dateStyle: "medium" },
                                                ).format(
                                                    new Date(
                                                        certificate.issued_at,
                                                    ),
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <Button
                                                    asChild
                                                    variant="outline"
                                                    size="sm"
                                                >
                                                    <a
                                                        href={certificate.url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        View / verify
                                                    </a>
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </main>
        </>
    );
}
