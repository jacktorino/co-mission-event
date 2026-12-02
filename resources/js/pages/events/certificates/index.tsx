import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type FormEvent,
    type PointerEvent as ReactPointerEvent,
} from "react";
import { Head, router, useForm } from "@inertiajs/react";
import {
    generate as generateCertificates,
    issueBulk as issueBulkCertificates,
    update as updateCertificateDesign,
} from "@/actions/App/Http/Controllers/EventCertificateController";
import { FileDropzone } from "@/components/file-dropzone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    certificateFontFamilies,
    certificateFontOptions,
    type CertificateFont,
} from "@/lib/certificate-fonts";

type TemplateId =
    | "classic"
    | "modern"
    | "minimal"
    | "elegant"
    | "corporate"
    | "academic"
    | "technology"
    | "creative";
type ToolTab = "templates" | "text" | "elements" | "uploads" | "fields";
type TextField = "title" | "message" | "signer_name" | "signer_title";
type ElementType = "text" | "shape" | "image";
type ShapeKind =
    | "line"
    | "rectangle"
    | "circle"
    | "border"
    | "corner"
    | "ribbon"
    | "badge"
    | "icon";
type AssetKey =
    | "background_image"
    | "signature_image"
    | "event_logo"
    | "organization_logo"
    | "decorative_artwork";

type CanvasElement = {
    id: string;
    type: ElementType;
    field?: TextField;
    content?: string;
    shape?: ShapeKind;
    src?: string;
    asset?: AssetKey;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    zIndex: number;
    style: {
        fontFamily?: CertificateFont;
        fontSize?: number;
        color?: string;
        fontWeight?: "normal" | "bold";
        fontStyle?: "normal" | "italic";
        textDecoration?: "none" | "underline";
        textAlign?: "left" | "center" | "right";
        letterSpacing?: number;
        lineHeight?: number;
        fill?: string;
        borderColor?: string;
        borderWidth?: number;
        opacity?: number;
    };
};

type CertificateDesign = {
    design_name: string;
    orientation: "landscape" | "portrait";
    enabled: boolean;
    eligibility_mode: "all_registered" | "checked_in" | "attendance_requirements";
    template: TemplateId;
    title: string;
    message: string;
    signer_name: string;
    signer_title: string;
    accent_color: string;
    background_color: string;
    title_font: CertificateFont;
    name_font: CertificateFont;
    body_font: CertificateFont;
    signer_font: CertificateFont;
    background_image_url: string | null;
    signature_image_url: string | null;
    event_logo_url: string | null;
    organization_logo_url: string | null;
    decorative_artwork_url: string | null;
    elements: CanvasElement[];
};

type CertificateDesignForm = CertificateDesign & {
    background_image: File | null;
    signature_image: File | null;
    event_logo: File | null;
    organization_logo: File | null;
    decorative_artwork: File | null;
    remove_background_image: boolean;
    remove_signature_image: boolean;
    remove_event_logo: boolean;
    remove_organization_logo: boolean;
    remove_decorative_artwork: boolean;
};

type IssuedCertificate = {
    id: number;
    identifier: string;
    issued_at: string;
    name: string;
    url: string;
};
type CertificateEligibilityMode = {
    value: CertificateDesign["eligibility_mode"];
    label: string;
    description: string;
};
type Recipient = {
    id: number;
    name: string;
    email: string;
    registration_status: string;
    registered_at: string | null;
    checked_in_at: string | null;
    attendance_status: "attended" | "not_attended";
    eligibility_status: "eligible" | "not_eligible";
    certificate_status: "issued" | "pending" | "revoked" | "reissued";
    certificate_number: string | null;
    preview_url: string;
    issue_url: string | null;
    reissue_url: string | null;
    revoke_url: string | null;
};
type RecipientDirectory = {
    data: Recipient[];
    current_page: number;
    last_page: number;
    total: number;
    links: Array<{ url: string | null; label: string; active: boolean }>;
};
type CertificateStats = {
    registered: number;
    eligible: number;
    issued: number;
    pending: number;
};
type Interaction = {
    kind: "drag" | "resize" | "rotate";
    id: string;
    startX: number;
    startY: number;
    original: CanvasElement;
};

const assetSlots: Array<{
    key: AssetKey;
    label: string;
    description: string;
    accept: string;
}> = [
    {
        key: "background_image",
        label: "Background image",
        description: "JPG, PNG, or WebP · up to 5 MB",
        accept: "image/png,image/jpeg,image/webp",
    },
    {
        key: "event_logo",
        label: "Event logo",
        description: "JPG, PNG, or WebP · up to 2 MB",
        accept: "image/png,image/jpeg,image/webp",
    },
    {
        key: "organization_logo",
        label: "Organization logo",
        description: "JPG, PNG, or WebP · up to 2 MB",
        accept: "image/png,image/jpeg,image/webp",
    },
    {
        key: "signature_image",
        label: "Signature image",
        description: "Transparent PNG or WebP · up to 2 MB",
        accept: "image/png,image/webp",
    },
    {
        key: "decorative_artwork",
        label: "Decorative artwork",
        description: "JPG, PNG, or WebP · up to 5 MB",
        accept: "image/png,image/jpeg,image/webp",
    },
];

const assetFileFields: Record<AssetKey, keyof CertificateDesignForm> = {
    background_image: "background_image",
    signature_image: "signature_image",
    event_logo: "event_logo",
    organization_logo: "organization_logo",
    decorative_artwork: "decorative_artwork",
};

const assetRemoveFields: Record<AssetKey, keyof CertificateDesignForm> = {
    background_image: "remove_background_image",
    signature_image: "remove_signature_image",
    event_logo: "remove_event_logo",
    organization_logo: "remove_organization_logo",
    decorative_artwork: "remove_decorative_artwork",
};

const CANVAS_WIDTH = 1000;
const CANVAS_HEIGHT = 707;

const templateDefinitions: Array<{
    id: TemplateId;
    label: string;
    description: string;
    eyebrow: string;
    accent: string;
    background: string;
    motif: "frame" | "band" | "minimal" | "corner" | "grid" | "seal";
}> = [
    {
        id: "classic",
        label: "Classic",
        description: "Formal framed award",
        eyebrow: "Certificate of distinction",
        accent: "#9a6b2f",
        background: "#fffdf8",
        motif: "frame",
    },
    {
        id: "modern",
        label: "Modern",
        description: "Clean color-block layout",
        eyebrow: "Official recognition",
        accent: "#2563eb",
        background: "#f8fbff",
        motif: "band",
    },
    {
        id: "minimal",
        label: "Minimalist",
        description: "Quiet and spacious",
        eyebrow: "Presented with appreciation",
        accent: "#334155",
        background: "#ffffff",
        motif: "minimal",
    },
    {
        id: "elegant",
        label: "Elegant",
        description: "Warm editorial details",
        eyebrow: "With sincere compliments",
        accent: "#8b5cf6",
        background: "#fbf8ff",
        motif: "corner",
    },
    {
        id: "corporate",
        label: "Corporate",
        description: "Confident and structured",
        eyebrow: "Professional achievement",
        accent: "#0f766e",
        background: "#f5fbfa",
        motif: "band",
    },
    {
        id: "academic",
        label: "Academic",
        description: "Scholarly and ceremonial",
        eyebrow: "Academic recognition",
        accent: "#b45309",
        background: "#fffaf0",
        motif: "seal",
    },
    {
        id: "technology",
        label: "Technology / Hackathon",
        description: "Energetic digital style",
        eyebrow: "Build • learn • ship",
        accent: "#06b6d4",
        background: "#071827",
        motif: "grid",
    },
    {
        id: "creative",
        label: "Creative",
        description: "Playful expressive award",
        eyebrow: "A moment worth celebrating",
        accent: "#db2777",
        background: "#fff7fb",
        motif: "corner",
    },
];

type RecipientFieldDefinition = {
    token: string;
    label: string;
    source: string;
};

const makeId = (prefix: string): string =>
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function textElement(
    id: string,
    content: string,
    x: number,
    y: number,
    width: number,
    height: number,
    style: CanvasElement["style"],
    field?: TextField,
): CanvasElement {
    return {
        id,
        type: "text",
        field,
        content,
        x,
        y,
        width,
        height,
        rotation: 0,
        zIndex: 1,
        style,
    };
}

function defaultElements(
    eventTitle: string,
    design: CertificateDesign,
): CanvasElement[] {
    const accent = design.accent_color;
    return [
        textElement("eyebrow", "CERTIFICATE OF RECOGNITION", 170, 75, 660, 34, {
            fontFamily: design.body_font,
            fontSize: 14,
            color: accent,
            fontWeight: "bold",
            textAlign: "center",
            letterSpacing: 4,
            lineHeight: 1.2,
        }),
        textElement(
            "title",
            design.title || "Certificate of Achievement",
            130,
            145,
            740,
            80,
            {
                fontFamily: design.title_font,
                fontSize: 46,
                color: accent,
                fontWeight: "bold",
                textAlign: "center",
                lineHeight: 1.1,
            },
            "title",
        ),
        textElement("event", eventTitle, 220, 245, 560, 34, {
            fontFamily: design.body_font,
            fontSize: 16,
            color: "#64748b",
            textAlign: "center",
            letterSpacing: 1.2,
            lineHeight: 1.2,
        }),
        textElement("recipient", "{{AttendeeName}}", 170, 300, 660, 70, {
            fontFamily: design.name_font,
            fontSize: 40,
            color: "#111827",
            fontWeight: "bold",
            textAlign: "center",
            lineHeight: 1.1,
        }),
        textElement(
            "message",
            design.message || "has successfully completed this program.",
            160,
            395,
            680,
            70,
            {
                fontFamily: design.body_font,
                fontSize: 18,
                color: "#475569",
                textAlign: "center",
                lineHeight: 1.4,
            },
            "message",
        ),
        textElement(
            "signer",
            design.signer_name || "Event Organizer",
            350,
            535,
            300,
            70,
            {
                fontFamily: design.signer_font,
                fontSize: 16,
                color: "#334155",
                textAlign: "center",
                lineHeight: 1.4,
            },
            "signer_name",
        ),
    ];
}

function shapeElement(
    id: string,
    shape: ShapeKind,
    x: number,
    y: number,
    width: number,
    height: number,
    zIndex: number,
    fill: string,
    borderColor: string,
    borderWidth = 2,
): CanvasElement {
    return {
        id,
        type: "shape",
        shape,
        x,
        y,
        width,
        height,
        rotation: 0,
        zIndex,
        style: { fill, borderColor, borderWidth, opacity: 1 },
    };
}

function templateElements(
    template: TemplateId,
    eventTitle: string,
    design: CertificateDesign,
): CanvasElement[] {
    const accent =
        templateDefinitions.find((definition) => definition.id === template)
            ?.accent ?? design.accent_color;
    const transparent = `${accent}18`;
    const decorations: Record<TemplateId, CanvasElement[]> = {
        classic: [
            shapeElement(
                "classic-frame",
                "border",
                28,
                28,
                944,
                651,
                0,
                "transparent",
                accent,
                4,
            ),
            shapeElement(
                "classic-line-top",
                "line",
                140,
                112,
                720,
                4,
                1,
                "transparent",
                accent,
                3,
            ),
            shapeElement(
                "classic-seal",
                "badge",
                850,
                70,
                78,
                78,
                1,
                transparent,
                accent,
                3,
            ),
        ],
        modern: [
            shapeElement(
                "modern-band",
                "rectangle",
                0,
                0,
                1000,
                175,
                0,
                accent,
                accent,
                0,
            ),
            shapeElement(
                "modern-accent",
                "rectangle",
                0,
                175,
                1000,
                12,
                1,
                `${accent}55`,
                `${accent}55`,
                0,
            ),
            shapeElement(
                "modern-line",
                "line",
                110,
                615,
                780,
                4,
                1,
                "transparent",
                accent,
                3,
            ),
        ],
        minimal: [
            shapeElement(
                "minimal-line-top",
                "line",
                110,
                105,
                780,
                3,
                0,
                "transparent",
                accent,
                2,
            ),
            shapeElement(
                "minimal-line-bottom",
                "line",
                110,
                590,
                780,
                3,
                0,
                "transparent",
                accent,
                2,
            ),
        ],
        elegant: [
            shapeElement(
                "elegant-corner-left",
                "corner",
                0,
                0,
                230,
                190,
                0,
                `${accent}28`,
                accent,
                2,
            ),
            shapeElement(
                "elegant-corner-right",
                "corner",
                770,
                517,
                230,
                190,
                0,
                `${accent}28`,
                accent,
                2,
            ),
            shapeElement(
                "elegant-seal",
                "circle",
                850,
                70,
                88,
                88,
                1,
                "transparent",
                accent,
                3,
            ),
        ],
        corporate: [
            shapeElement(
                "corporate-band",
                "rectangle",
                0,
                0,
                1000,
                135,
                0,
                accent,
                accent,
                0,
            ),
            shapeElement(
                "corporate-rule",
                "line",
                90,
                170,
                820,
                4,
                1,
                "transparent",
                accent,
                3,
            ),
            shapeElement(
                "corporate-badge",
                "badge",
                835,
                42,
                92,
                92,
                1,
                `${accent}22`,
                accent,
                3,
            ),
        ],
        academic: [
            shapeElement(
                "academic-frame",
                "border",
                34,
                34,
                932,
                639,
                0,
                "transparent",
                accent,
                3,
            ),
            shapeElement(
                "academic-seal",
                "badge",
                835,
                70,
                100,
                100,
                1,
                `${accent}20`,
                accent,
                4,
            ),
            shapeElement(
                "academic-rule",
                "line",
                175,
                260,
                650,
                4,
                1,
                "transparent",
                accent,
                2,
            ),
        ],
        technology: [
            shapeElement(
                "technology-grid",
                "rectangle",
                0,
                0,
                1000,
                707,
                0,
                "transparent",
                `${accent}50`,
                1,
            ),
            shapeElement(
                "technology-bar",
                "rectangle",
                0,
                0,
                1000,
                18,
                1,
                accent,
                accent,
                0,
            ),
            shapeElement(
                "technology-line",
                "line",
                120,
                610,
                760,
                4,
                1,
                "transparent",
                accent,
                3,
            ),
            shapeElement(
                "technology-node",
                "circle",
                840,
                65,
                95,
                95,
                1,
                `${accent}28`,
                accent,
                3,
            ),
        ],
        creative: [
            shapeElement(
                "creative-circle-left",
                "circle",
                25,
                25,
                150,
                150,
                0,
                `${accent}22`,
                accent,
                3,
            ),
            shapeElement(
                "creative-circle-right",
                "circle",
                825,
                535,
                150,
                150,
                0,
                `${accent}22`,
                accent,
                3,
            ),
            shapeElement(
                "creative-ribbon",
                "ribbon",
                190,
                600,
                620,
                28,
                1,
                accent,
                accent,
                0,
            ),
        ],
    };
    return [
        ...decorations[template],
        ...defaultElements(eventTitle, { ...design, accent_color: accent }).map(
            (element, index) => ({ ...element, zIndex: index + 10 }),
        ),
    ];
}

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
        <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
            {label}
            <select
                id={id}
                value={value}
                onChange={(change) =>
                    onChange(change.target.value as CertificateFont)
                }
                className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
            >
                {certificateFontOptions.map((font) => (
                    <option key={font.value} value={font.value}>
                        {font.label}
                    </option>
                ))}
            </select>
        </label>
    );
}

function CertificateAssetManager({
    previews,
    fileNames,
    errors,
    onFileChange,
    onRemove,
    onPlace,
}: {
    previews: Record<AssetKey, string | null>;
    fileNames: Record<AssetKey, string | undefined>;
    errors: Record<string, string | undefined>;
    onFileChange: (key: AssetKey, file: File | null) => void;
    onRemove: (key: AssetKey) => void;
    onPlace: (key: AssetKey) => void;
}) {
    return (
        <div className="space-y-3 border-t pt-4">
            <div>
                <h3 className="text-sm font-semibold">Design assets</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                    Upload reusable artwork, then place logos or signatures on the canvas.
                </p>
            </div>
            {assetSlots.map((slot) => (
                <div key={slot.key} className="space-y-1.5 rounded-lg border p-2">
                    <Label className="text-xs">{slot.label}</Label>
                    <FileDropzone
                        id={`certificate-${slot.key}`}
                        accept={slot.accept}
                        fileName={fileNames[slot.key]}
                        onFileChange={(file) => onFileChange(slot.key, file)}
                        description={slot.description}
                    />
                    {errors[slot.key] && (
                        <p role="alert" className="text-xs text-destructive">
                            {errors[slot.key]}
                        </p>
                    )}
                    {previews[slot.key] && (
                        <div className="flex items-center gap-2">
                            <img
                                src={previews[slot.key] ?? undefined}
                                alt={`${slot.label} preview`}
                                className="size-10 rounded border object-contain"
                            />
                            <Button type="button" size="sm" variant="outline" onClick={() => onPlace(slot.key)}>
                                Place
                            </Button>
                            <Button type="button" size="sm" variant="ghost" onClick={() => onRemove(slot.key)}>
                                Remove
                            </Button>
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}

function ElementShape({ element }: { element: CanvasElement }) {
    const style = {
        backgroundColor: element.style.fill,
        borderColor: element.style.borderColor,
        borderWidth: element.style.borderWidth,
        opacity: element.style.opacity ?? 1,
    };
    if (element.shape === "line")
        return (
            <div
                className="absolute inset-x-0 top-1/2 border-t"
                style={{
                    borderColor: element.style.borderColor,
                    borderWidth: element.style.borderWidth ?? 2,
                }}
            />
        );
    if (element.shape === "circle" || element.shape === "badge")
        return <div className="size-full rounded-full border" style={style} />;
    if (element.shape === "corner")
        return <div className="size-full rounded-br-[100%]" style={style} />;
    if (element.shape === "ribbon")
        return (
            <div
                className="size-full skew-x-[-12deg] rounded-sm"
                style={style}
            />
        );
    if (element.shape === "icon")
        return (
            <div
                className="grid size-full place-items-center text-3xl"
                style={{ color: element.style.fill }}
            >
                ✦
            </div>
        );
    return <div className="size-full rounded-sm border" style={style} />;
}

export default function EventCertificates({
    event,
    design,
    eligibleCount,
    issuedCount,
    certificates,
    certificateEligibilityModes,
    certificateStats,
    recipientDirectory,
    recipientFilters,
    recipientFields,
}: {
    eventNavigation: Record<string, unknown>;
    event: { id: number; title: string };
    design: CertificateDesign;
    eligibleCount: number;
    issuedCount: number;
    certificates: IssuedCertificate[];
    certificateEligibilityModes: CertificateEligibilityMode[];
    certificateStats: CertificateStats;
    recipientDirectory: RecipientDirectory;
    recipientFilters: {
        search: string;
        status: string;
        attendance: string;
        eligibility: string;
        issuance: string;
    };
    recipientFields: RecipientFieldDefinition[];
}) {
    const initialElements =
        design.elements?.length > 0
            ? design.elements
            : defaultElements(event.title, design);
    const form = useForm<CertificateDesignForm>({
        ...design,
        elements: initialElements,
        background_image: null,
        signature_image: null,
        event_logo: null,
        organization_logo: null,
        decorative_artwork: null,
        remove_background_image: false,
        remove_signature_image: false,
        remove_event_logo: false,
        remove_organization_logo: false,
        remove_decorative_artwork: false,
    });
    const canvasRef = useRef<HTMLDivElement>(null);
    const [activeTab, setActiveTab] = useState<ToolTab>("templates");
    const [selectedId, setSelectedId] = useState<string | null>(
        initialElements[1]?.id ?? null,
    );
    const [editingId, setEditingId] = useState<string | null>(null);
    const [interaction, setInteraction] = useState<Interaction | null>(null);
    const [clipboard, setClipboard] = useState<CanvasElement | null>(null);
    const [zoom, setZoom] = useState(78);
    const [showGrid, setShowGrid] = useState(false);
    const [selectedRecipients, setSelectedRecipients] = useState<number[]>([]);
    const [isIssuingRecipients, setIsIssuingRecipients] = useState(false);
    const [backgroundPreview, setBackgroundPreview] = useState<string | null>(
        design.background_image_url,
    );
    const [signaturePreview, setSignaturePreview] = useState<string | null>(
        design.signature_image_url,
    );
    const [assetPreviews, setAssetPreviews] = useState<
        Record<AssetKey, string | null>
    >({
        background_image: design.background_image_url,
        signature_image: design.signature_image_url,
        event_logo: design.event_logo_url,
        organization_logo: design.organization_logo_url,
        decorative_artwork: design.decorative_artwork_url,
    });
    const appliedTemplate = useRef<TemplateId>(form.data.template);
    const selected =
        form.data.elements.find((element) => element.id === selectedId) ?? null;
    const selectedTemplate = useMemo(
        () =>
            templateDefinitions.find(
                (template) => template.id === form.data.template,
            ) ?? templateDefinitions[0],
        [form.data.template],
    );
    const canIssueCertificates = design.enabled && form.data.enabled;

    function toggleRecipient(id: number): void {
        setSelectedRecipients((current) =>
            current.includes(id)
                ? current.filter((selected) => selected !== id)
                : [...current, id],
        );
    }

    function issueSelectedRecipients(): void {
        if (selectedRecipients.length === 0) {
            return;
        }

        router.post(
            issueBulkCertificates.url(event.id),
            { registration_ids: selectedRecipients },
            {
                preserveScroll: true,
                onSuccess: () => setSelectedRecipients([]),
                onStart: () => setIsIssuingRecipients(true),
                onFinish: () => setIsIssuingRecipients(false),
            },
        );
    }

    function issueAllEligibleRecipients(): void {
        if (!window.confirm("Issue certificates to all currently eligible attendees?")) {
            return;
        }

        router.post(issueBulkCertificates.url(event.id), {}, {
            preserveScroll: true,
            onStart: () => setIsIssuingRecipients(true),
            onFinish: () => setIsIssuingRecipients(false),
        });
    }

    useEffect(() => {
        if (form.data.background_image === null) {
            setBackgroundPreview(
                form.data.remove_background_image
                    ? null
                    : form.data.background_image_url,
            );
            return;
        }
        const url = URL.createObjectURL(form.data.background_image);
        setBackgroundPreview(url);
        return () => URL.revokeObjectURL(url);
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
        const url = URL.createObjectURL(form.data.signature_image);
        setSignaturePreview(url);
        return () => URL.revokeObjectURL(url);
    }, [
        form.data.signature_image,
        form.data.signature_image_url,
        form.data.remove_signature_image,
    ]);
    useEffect(() => {
        const created: string[] = [];
        const next = {} as Record<AssetKey, string | null>;
        assetSlots.forEach(({ key }) => {
            const file = form.data[assetFileFields[key]];
            const removeField = assetRemoveFields[key];
            if (file instanceof File) {
                next[key] = URL.createObjectURL(file);
                created.push(next[key]);
                return;
            }
            if (form.data[removeField] === true) {
                next[key] = null;
                return;
            }
            const urlKey = `${key}_url` as
                | "background_image_url"
                | "signature_image_url"
                | "event_logo_url"
                | "organization_logo_url"
                | "decorative_artwork_url";
            next[key] = form.data[urlKey];
        });
        setAssetPreviews(next);
        return () => created.forEach((url) => URL.revokeObjectURL(url));
    }, [
        form.data.background_image,
        form.data.signature_image,
        form.data.event_logo,
        form.data.organization_logo,
        form.data.decorative_artwork,
        form.data.remove_background_image,
        form.data.remove_signature_image,
        form.data.remove_event_logo,
        form.data.remove_organization_logo,
        form.data.remove_decorative_artwork,
        form.data.background_image_url,
        form.data.signature_image_url,
        form.data.event_logo_url,
        form.data.organization_logo_url,
        form.data.decorative_artwork_url,
    ]);
    useEffect(() => {
        if (appliedTemplate.current === form.data.template) return;
        if (
            form.data.elements.length > 0 &&
            !window.confirm(
                "Load this template? Your current canvas elements will be replaced.",
            )
        ) {
            form.setData("template", appliedTemplate.current);
            return;
        }
        const definition =
            templateDefinitions.find(
                (item) => item.id === form.data.template,
            ) ?? templateDefinitions[0];
        const nextElements = templateElements(form.data.template, event.title, {
            ...form.data,
            accent_color: definition.accent,
            background_color: definition.background,
        });
        appliedTemplate.current = form.data.template;
        form.setData("accent_color", definition.accent);
        form.setData("background_color", definition.background);
        form.setData("elements", nextElements);
        setSelectedId(
            nextElements.find((element) => element.id === "title")?.id ??
                nextElements[0]?.id ??
                null,
        );
        setEditingId(null);
    }, [event.title, form.data.template]);

    function updateElement(id: string, patch: Partial<CanvasElement>): void {
        form.setData(
            "elements",
            form.data.elements.map((element) =>
                element.id === id ? { ...element, ...patch } : element,
            ),
        );
    }

    function updateStyle(id: string, patch: CanvasElement["style"]): void {
        const element = form.data.elements.find((item) => item.id === id);
        if (element)
            updateElement(id, { style: { ...element.style, ...patch } });
    }

    function syncLinkedField(element: CanvasElement, content: string): void {
        if (element.field) form.setData(element.field, content);
    }

    function updateContent(id: string, content: string): void {
        const element = form.data.elements.find((item) => item.id === id);
        if (element) {
            updateElement(id, { content });
            syncLinkedField(element, content);
        }
    }

    function canvasPoint(
        clientX: number,
        clientY: number,
    ): { x: number; y: number } {
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return { x: 0, y: 0 };
        return {
            x: ((clientX - rect.left) / rect.width) * CANVAS_WIDTH,
            y: ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
        };
    }

    function beginInteraction(
        kind: Interaction["kind"],
        event: ReactPointerEvent,
        element: CanvasElement,
    ): void {
        event.stopPropagation();
        setSelectedId(element.id);
        const point = canvasPoint(event.clientX, event.clientY);
        setInteraction({
            kind,
            id: element.id,
            startX: point.x,
            startY: point.y,
            original: element,
        });
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    useEffect(() => {
        function move(event: PointerEvent): void {
            if (!interaction) return;
            const point = canvasPoint(event.clientX, event.clientY);
            const dx = point.x - interaction.startX;
            const dy = point.y - interaction.startY;
            const original = interaction.original;
            if (interaction.kind === "drag")
                updateElement(original.id, {
                    x: Math.max(
                        0,
                        Math.min(
                            CANVAS_WIDTH - original.width,
                            original.x + dx,
                        ),
                    ),
                    y: Math.max(
                        0,
                        Math.min(
                            CANVAS_HEIGHT - original.height,
                            original.y + dy,
                        ),
                    ),
                });
            if (interaction.kind === "resize")
                updateElement(original.id, {
                    width: Math.max(
                        24,
                        Math.min(
                            CANVAS_WIDTH - original.x,
                            original.width + dx,
                        ),
                    ),
                    height: Math.max(
                        18,
                        Math.min(
                            CANVAS_HEIGHT - original.y,
                            original.height + dy,
                        ),
                    ),
                });
            if (interaction.kind === "rotate") {
                const centerX = original.x + original.width / 2;
                const centerY = original.y + original.height / 2;
                const angle =
                    Math.atan2(point.y - centerY, point.x - centerX) *
                        (180 / Math.PI) +
                    90;
                updateElement(original.id, { rotation: Math.round(angle) });
            }
        }
        function up(): void {
            setInteraction(null);
        }
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        return () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
        };
    }, [interaction]);

    function addText(content: string, field?: TextField): void {
        const element = textElement(
            makeId("text"),
            content,
            300,
            260 + form.data.elements.length * 12,
            400,
            58,
            {
                fontFamily: form.data.body_font,
                fontSize: 22,
                color: "#334155",
                textAlign: "center",
                lineHeight: 1.3,
            },
            field,
        );
        form.setData("elements", [...form.data.elements, element]);
        setSelectedId(element.id);
        setEditingId(element.id);
        setActiveTab("text");
    }

    function addShape(shape: ShapeKind): void {
        const element: CanvasElement = {
            id: makeId("shape"),
            type: "shape",
            shape,
            x: 110,
            y: 100,
            width: shape === "line" ? 780 : 130,
            height: shape === "line" ? 4 : 80,
            rotation: 0,
            zIndex: form.data.elements.length + 1,
            style: {
                fill: `${form.data.accent_color}22`,
                borderColor: form.data.accent_color,
                borderWidth: 2,
                opacity: 1,
            },
        };
        form.setData("elements", [...form.data.elements, element]);
        setSelectedId(element.id);
        setSelectedId(element.id);
    }

    function chooseTemplate(template: TemplateId): void {
        if (template === form.data.template) return;
        if (
            form.data.elements.length > 0 &&
            !window.confirm(
                "Load this template? Your current canvas elements will be replaced.",
            )
        )
            return;
        const definition =
            templateDefinitions.find((item) => item.id === template) ??
            templateDefinitions[0];
        const nextElements = templateElements(template, event.title, {
            ...form.data,
            accent_color: definition.accent,
            background_color: definition.background,
        });
        form.setData("template", template);
        form.setData("accent_color", definition.accent);
        form.setData("background_color", definition.background);
        form.setData("elements", nextElements);
        setSelectedId(
            nextElements.find((element) => element.id === "title")?.id ??
                nextElements[0]?.id ??
                null,
        );
        setEditingId(null);
    }

    function placeAsset(key: AssetKey): void {
        const src = assetPreviews[key];
        if (!src) return;
        const existing = selected?.type === "image" ? selected : null;
        if (existing) {
            updateElement(existing.id, { asset: key, src });
            return;
        }
        const image: CanvasElement = {
            id: makeId("image"),
            type: "image",
            asset: key,
            src,
            x: key === "background_image" ? 80 : 390,
            y: key === "background_image" ? 80 : 490,
            width: key === "background_image" ? 840 : 220,
            height: key === "background_image" ? 540 : 100,
            rotation: 0,
            zIndex: form.data.elements.length + 1,
            style: { opacity: 1 },
        };
        form.setData("elements", [...form.data.elements, image]);
        setSelectedId(image.id);
    }

    function setAssetFile(key: AssetKey, file: File | null): void {
        form.setData(assetFileFields[key] as never, file as never);
        form.setData(assetRemoveFields[key] as never, false as never);
    }

    function removeAsset(key: AssetKey): void {
        form.setData(assetRemoveFields[key] as never, true as never);
        form.setData(assetFileFields[key] as never, null as never);
    }

    function duplicateSelected(): void {
        if (!selected) return;
        const copy = {
            ...selected,
            id: makeId("copy"),
            x: Math.min(CANVAS_WIDTH - selected.width, selected.x + 24),
            y: Math.min(CANVAS_HEIGHT - selected.height, selected.y + 24),
            zIndex:
                Math.max(...form.data.elements.map((item) => item.zIndex), 0) +
                1,
        };
        form.setData("elements", [...form.data.elements, copy]);
        setSelectedId(copy.id);
    }

    function deleteSelected(): void {
        if (!selected) return;
        form.setData(
            "elements",
            form.data.elements.filter((element) => element.id !== selected.id),
        );
        setSelectedId(null);
        setEditingId(null);
    }
    function changeLayer(
        direction: "forward" | "back" | "front" | "backmost",
    ): void {
        if (!selected) return;
        const max = Math.max(
            ...form.data.elements.map((element) => element.zIndex),
            0,
        );
        const next =
            direction === "front"
                ? max + 1
                : direction === "backmost"
                  ? 0
                  : selected.zIndex + (direction === "forward" ? 1 : -1);
        updateElement(selected.id, { zIndex: Math.max(0, next) });
    }

    function saveDesign(eventTarget: FormEvent<HTMLFormElement>): void {
        eventTarget.preventDefault();
        form.put(updateCertificateDesign.url(event.id), {
            preserveScroll: true,
        });
    }

    useEffect(() => {
        function keyboard(event: KeyboardEvent): void {
            if (editingId) return;
            if (event.key === "Delete") {
                event.preventDefault();
                deleteSelected();
            }
            if (event.ctrlKey && event.key.toLowerCase() === "d") {
                event.preventDefault();
                duplicateSelected();
            }
            if (event.ctrlKey && event.key.toLowerCase() === "c" && selected) {
                event.preventDefault();
                setClipboard(selected);
            }
            if (event.ctrlKey && event.key.toLowerCase() === "v" && clipboard) {
                event.preventDefault();
                const copy = {
                    ...clipboard,
                    id: makeId("paste"),
                    x: clipboard.x + 20,
                    y: clipboard.y + 20,
                };
                form.setData("elements", [...form.data.elements, copy]);
                setSelectedId(copy.id);
            }
        }
        window.addEventListener("keydown", keyboard);
        return () => window.removeEventListener("keydown", keyboard);
    }, [clipboard, editingId, selected, form.data.elements]);

    return (
        <>
            <Head title={`Certificate designer · ${event.title}`} />
            <main className="flex min-h-screen flex-col bg-muted/30">
                <form
                    onSubmit={saveDesign}
                    className="flex min-h-screen flex-col"
                >
                    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
                        <div className="flex min-w-0 items-center gap-3">
                            <div className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
                                ✦
                            </div>
                            <div>
                                <Input
                                    aria-label="Design name"
                                    value={form.data.design_name}
                                    onChange={(change) =>
                                        form.setData(
                                            "design_name",
                                            change.target.value,
                                        )
                                    }
                                    className="h-7 w-64 border-transparent bg-transparent px-1 text-sm font-semibold shadow-none"
                                />
                                <p className="px-1 text-xs text-muted-foreground">
                                    {form.processing
                                        ? "Saving design…"
                                        : form.isDirty
                                          ? "Unsaved changes"
                                          : "Ready to edit"}
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <label className="flex items-center gap-2 rounded-full border bg-background px-3 py-1.5 text-xs font-medium">
                                <input
                                    type="checkbox"
                                    checked={form.data.enabled}
                                    onChange={(change) =>
                                        form.setData(
                                            "enabled",
                                            change.target.checked,
                                        )
                                    }
                                    className="size-3.5 accent-primary"
                                />
                                Enabled
                            </label>
                            <label className="flex items-center gap-2 rounded-full border bg-background px-3 py-1.5 text-xs font-medium">
                                Eligibility
                                <select
                                    value={form.data.eligibility_mode}
                                    onChange={(change) =>
                                        form.setData(
                                            "eligibility_mode",
                                            change.target.value as CertificateDesign["eligibility_mode"],
                                        )
                                    }
                                    className="bg-transparent text-xs outline-none"
                                >
                                    {certificateEligibilityModes.map((mode) => (
                                        <option key={mode.value} value={mode.value}>
                                            {mode.label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <Button type="submit" disabled={form.processing}>
                                Save design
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
                                Issue certificates
                            </Button>
                        </div>
                    </header>
                    <div className="grid flex-1 lg:grid-cols-[14rem_minmax(0,1fr)_18rem]">
                        <aside className="border-b bg-background lg:border-r lg:border-b-0">
                            <nav
                                className="grid grid-cols-5 gap-1 border-b p-2 lg:grid-cols-1 lg:p-3"
                                aria-label="Certificate tools"
                            >
                                {(
                                    [
                                        ["templates", "▦", "Templates"],
                                        ["text", "T", "Text"],
                                        ["elements", "◇", "Elements"],
                                        ["uploads", "↑", "Uploads"],
                                        ["fields", "{}", "Recipient fields"],
                                    ] as const
                                ).map(([tab, icon, label]) => (
                                    <button
                                        key={tab}
                                        type="button"
                                        onClick={() => setActiveTab(tab)}
                                        className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2 text-[11px] font-medium lg:flex-row lg:justify-start lg:gap-3 lg:px-3 ${activeTab === tab ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"}`}
                                    >
                                        <span className="grid size-7 place-items-center rounded-md bg-muted/70 text-sm">
                                            {icon}
                                        </span>
                                        {label}
                                    </button>
                                ))}
                            </nav>
                            <div className="max-h-[32rem] overflow-y-auto p-3 lg:max-h-[calc(100vh-7rem)]">
                                {activeTab === "templates" && (
                                    <div className="space-y-3">
                                        <div>
                                            <h2 className="text-sm font-semibold">
                                                Templates
                                            </h2>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                Choose a visual direction before
                                                customizing the canvas.
                                            </p>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                                            {templateDefinitions.map(
                                                (template) => (
                                                    <button
                                                        key={template.id}
                                                        type="button"
                                                        onClick={() => {
                                                            form.setData(
                                                                "template",
                                                                template.id,
                                                            );
                                                            form.setData(
                                                                "accent_color",
                                                                template.accent,
                                                            );
                                                        }}
                                                        className={`rounded-xl border p-2 text-left ${form.data.template === template.id ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "hover:border-primary/50"}`}
                                                    >
                                                        <div
                                                            className="relative aspect-[1.5] overflow-hidden rounded-lg border"
                                                            style={{
                                                                backgroundColor:
                                                                    template.background,
                                                            }}
                                                        >
                                                            <div
                                                                className={`absolute inset-1.5 ${template.motif === "frame" ? "border" : ""}`}
                                                                style={{
                                                                    borderColor:
                                                                        template.accent,
                                                                }}
                                                            />
                                                            {template.motif ===
                                                                "band" && (
                                                                <div
                                                                    className="absolute inset-y-0 left-0 w-1/4"
                                                                    style={{
                                                                        backgroundColor:
                                                                            template.accent,
                                                                    }}
                                                                />
                                                            )}
                                                            {template.motif ===
                                                                "grid" && (
                                                                <div
                                                                    className="absolute inset-0 opacity-20"
                                                                    style={{
                                                                        backgroundImage: `linear-gradient(${template.accent} 1px, transparent 1px), linear-gradient(90deg, ${template.accent} 1px, transparent 1px)`,
                                                                        backgroundSize:
                                                                            "10px 10px",
                                                                    }}
                                                                />
                                                            )}
                                                            {template.motif ===
                                                                "seal" && (
                                                                <div
                                                                    className="absolute right-2 top-2 size-5 rounded-full border-2"
                                                                    style={{
                                                                        borderColor:
                                                                            template.accent,
                                                                    }}
                                                                />
                                                            )}
                                                            <div className="absolute inset-x-3 top-1/2 space-y-1 -translate-y-1/2">
                                                                <div
                                                                    className="h-1 w-1/2 rounded-full"
                                                                    style={{
                                                                        backgroundColor:
                                                                            template.accent,
                                                                    }}
                                                                />
                                                                <div className="h-1 w-3/4 rounded-full bg-foreground/20" />
                                                            </div>
                                                        </div>
                                                        <span className="mt-2 block truncate text-xs font-semibold">
                                                            {template.label}
                                                        </span>
                                                        <span className="block truncate text-[10px] text-muted-foreground">
                                                            {
                                                                template.description
                                                            }
                                                        </span>
                                                    </button>
                                                ),
                                            )}
                                        </div>
                                    </div>
                                )}
                                {activeTab === "text" && (
                                    <div className="space-y-3">
                                        <div>
                                            <h2 className="text-sm font-semibold">
                                                Text layers
                                            </h2>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                Add a layer, then edit it
                                                directly on the canvas or in
                                                Properties.
                                            </p>
                                        </div>
                                        <div className="grid gap-2">
                                            {[
                                                [
                                                    "Main heading",
                                                    "Certificate heading",
                                                ],
                                                [
                                                    "Subheading",
                                                    "Presented with appreciation",
                                                ],
                                                [
                                                    "Recipient name",
                                                    "{{AttendeeName}}",
                                                ],
                                                [
                                                    "Description",
                                                    "In recognition of outstanding participation.",
                                                ],
                                                [
                                                    "Award wording",
                                                    "has successfully completed this program.",
                                                ],
                                                [
                                                    "Event information",
                                                    "{{EventName}} • {{EventDate}}",
                                                ],
                                                [
                                                    "Signatory name",
                                                    "Event Organizer",
                                                ],
                                                [
                                                    "Signatory title",
                                                    "Program Director",
                                                ],
                                            ].map(([label, value]) => (
                                                <button
                                                    key={label}
                                                    type="button"
                                                    onClick={() =>
                                                        addText(value)
                                                    }
                                                    className="flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-xs font-medium hover:border-primary hover:bg-primary/5"
                                                >
                                                    <span className="text-base font-bold">
                                                        T
                                                    </span>
                                                    {label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {activeTab === "elements" && (
                                    <div className="space-y-3">
                                        <div>
                                            <h2 className="text-sm font-semibold">
                                                Elements
                                            </h2>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                Drag, resize, rotate, and layer
                                                these accents on the canvas.
                                            </p>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            {(
                                                [
                                                    "line",
                                                    "rectangle",
                                                    "circle",
                                                    "border",
                                                    "corner",
                                                    "ribbon",
                                                    "badge",
                                                    "icon",
                                                ] as ShapeKind[]
                                            ).map((shape) => (
                                                <button
                                                    key={shape}
                                                    type="button"
                                                    onClick={() =>
                                                        addShape(shape)
                                                    }
                                                    className="rounded-lg border px-2 py-3 text-xs font-medium capitalize hover:border-primary hover:bg-primary/5"
                                                >
                                                    <span className="mb-1 block text-lg">
                                                        {shape === "circle"
                                                            ? "○"
                                                            : shape === "line"
                                                              ? "―"
                                                              : shape ===
                                                                  "rectangle"
                                                                ? "□"
                                                                : "✦"}
                                                    </span>
                                                    {shape}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {activeTab === "uploads" && (
                                    <div className="space-y-4">
                                        <div>
                                            <h2 className="text-sm font-semibold">
                                                Uploads
                                            </h2>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                Upload artwork used by the
                                                certificate design.
                                            </p>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs">
                                                Background image
                                            </Label>
                                            <FileDropzone
                                                id="certificate-background"
                                                accept="image/png,image/jpeg,image/webp"
                                                fileName={
                                                    form.data.background_image
                                                        ?.name
                                                }
                                                onFileChange={(file) => {
                                                    form.setData(
                                                        "background_image",
                                                        file,
                                                    );
                                                    form.setData(
                                                        "remove_background_image",
                                                        false,
                                                    );
                                                }}
                                                description="PNG, JPG, or WebP · up to 5 MB"
                                            />
                                            {backgroundPreview && (
                                                <button
                                                    type="button"
                                                    className="text-xs text-destructive hover:underline"
                                                    onClick={() => {
                                                        form.setData(
                                                            "remove_background_image",
                                                            true,
                                                        );
                                                        form.setData(
                                                            "background_image",
                                                            null,
                                                        );
                                                    }}
                                                >
                                                    Remove background
                                                </button>
                                            )}
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs">
                                                Signature image
                                            </Label>
                                            <FileDropzone
                                                id="certificate-signature"
                                                accept="image/png,image/webp"
                                                fileName={
                                                    form.data.signature_image
                                                        ?.name
                                                }
                                                onFileChange={(file) => {
                                                    form.setData(
                                                        "signature_image",
                                                        file,
                                                    );
                                                    form.setData(
                                                        "remove_signature_image",
                                                        false,
                                                    );
                                                }}
                                                description="Transparent PNG or WebP · up to 2 MB"
                                            />
                                            {signaturePreview && (
                                                <button
                                                    type="button"
                                                    className="text-xs text-primary hover:underline"
                                                    onClick={() => {
                                                        const image: CanvasElement =
                                                            {
                                                                id: makeId(
                                                                    "image",
                                                                ),
                                                                type: "image",
                                                                src: signaturePreview,
                                                                x: 390,
                                                                y: 490,
                                                                width: 220,
                                                                height: 100,
                                                                rotation: 0,
                                                                zIndex:
                                                                    form.data
                                                                        .elements
                                                                        .length +
                                                                    1,
                                                                style: {
                                                                    opacity: 1,
                                                                },
                                                            };
                                                        form.setData(
                                                            "elements",
                                                            [
                                                                ...form.data
                                                                    .elements,
                                                                image,
                                                            ],
                                                        );
                                                        setSelectedId(image.id);
                                                    }}
                                                >
                                                    Place signature on canvas
                                                </button>
                                            )}
                                        </div>
                                        {form.errors.background_image && (
                                            <p
                                                role="alert"
                                                className="text-xs text-destructive"
                                            >
                                                {form.errors.background_image}
                                            </p>
                                        )}
                                        {form.errors.signature_image && (
                                            <p
                                                role="alert"
                                                className="text-xs text-destructive"
                                            >
                                                {form.errors.signature_image}
                                            </p>
                                        )}
                                    </div>
                                )}
                                {activeTab === "fields" && (
                                    <div className="space-y-3">
                                        <div>
                                            <h2 className="text-sm font-semibold">
                                                Recipient fields
                                            </h2>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                Insert dynamic tokens into a
                                                text layer. They remain
                                                independent from visual styling.
                                            </p>
                                        </div>
                                        <div className="grid gap-2">
                                            {recipientFields.map(
                                                (field) => (
                                                    <button
                                                        key={field.token}
                                                        type="button"
                                                        onClick={() => {
                                                            if (
                                                                selected?.type ===
                                                                "text"
                                                            )
                                                                updateContent(
                                                                    selected.id,
                                                                    `${selected.content ?? ""} ${field.token}`.trim(),
                                                                );
                                                            else addText(field.token);
                                                        }}
                                                        className="rounded-lg border p-3 text-left hover:border-primary hover:bg-primary/5"
                                                    >
                                                        <code className="text-xs font-semibold text-primary">
                                                            {field.token}
                                                        </code>
                                                        <span className="mt-1 block text-[11px] text-muted-foreground">
                                                            {field.label} · {field.source}
                                                        </span>
                                                    </button>
                                                ),
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        {activeTab === "uploads" && (
                            <CertificateAssetManager
                                previews={assetPreviews}
                                fileNames={{
                                    background_image: form.data.background_image?.name,
                                    signature_image: form.data.signature_image?.name,
                                    event_logo: form.data.event_logo?.name,
                                    organization_logo: form.data.organization_logo?.name,
                                    decorative_artwork: form.data.decorative_artwork?.name,
                                }}
                                errors={{
                                    background_image: form.errors.background_image,
                                    signature_image: form.errors.signature_image,
                                    event_logo: form.errors.event_logo,
                                    organization_logo: form.errors.organization_logo,
                                    decorative_artwork: form.errors.decorative_artwork,
                                }}
                                onFileChange={setAssetFile}
                                onRemove={removeAsset}
                                onPlace={placeAsset}
                            />
                        )}
                        </aside>

                        <section className="min-w-0 bg-muted/40">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-background px-4 py-2">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-medium text-muted-foreground">
                                        Canvas
                                    </span>
                                    <select
                                        value={form.data.orientation}
                                        onChange={(change) =>
                                            form.setData(
                                                "orientation",
                                                change.target.value as
                                                    "landscape" | "portrait",
                                            )
                                        }
                                        className="h-8 rounded-md border bg-background px-2 text-xs"
                                    >
                                        <option value="landscape">
                                            Landscape
                                        </option>
                                        <option value="portrait">
                                            Portrait
                                        </option>
                                    </select>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={
                                            showGrid ? "secondary" : "outline"
                                        }
                                        onClick={() =>
                                            setShowGrid((value) => !value)
                                        }
                                    >
                                        Grid {showGrid ? "on" : "off"}
                                    </Button>
                                </div>
                                <div className="flex items-center gap-1">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setZoom(78)}
                                    >
                                        Fit
                                    </Button>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        aria-label="Zoom out"
                                        onClick={() =>
                                            setZoom((value) =>
                                                Math.max(45, value - 5),
                                            )
                                        }
                                    >
                                        −
                                    </Button>
                                    <span className="w-10 text-center text-xs text-muted-foreground">
                                        {zoom}%
                                    </span>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        aria-label="Zoom in"
                                        onClick={() =>
                                            setZoom((value) =>
                                                Math.min(120, value + 5),
                                            )
                                        }
                                    >
                                        +
                                    </Button>
                                </div>
                            </div>
                            <div
                                className="flex min-h-[40rem] items-center justify-center overflow-auto p-6 sm:p-10"
                                style={{
                                    backgroundImage: showGrid
                                        ? "linear-gradient(to right, hsl(var(--border) / .4) 1px, transparent 1px), linear-gradient(to bottom, hsl(var(--border) / .4) 1px, transparent 1px)"
                                        : undefined,
                                    backgroundSize: "24px 24px",
                                }}
                            >
                                <div
                                    ref={canvasRef}
                                    onPointerDown={() => {
                                        setSelectedId(null);
                                        setEditingId(null);
                                    }}
                                    className="relative shrink-0 overflow-hidden shadow-2xl transition-all"
                                    style={{
                                        width: `${((form.data.orientation === "landscape" ? 760 : 540) * zoom) / 100}px`,
                                        aspectRatio:
                                            form.data.orientation ===
                                            "landscape"
                                                ? "1.414 / 1"
                                                : "1 / 1.414",
                                        backgroundColor:
                                            form.data.background_color,
                                        backgroundImage: backgroundPreview
                                            ? `url(${backgroundPreview})`
                                            : undefined,
                                        backgroundSize: "cover",
                                        backgroundPosition: "center",
                                    }}
                                >
                                    <div className="absolute inset-0 bg-white/0" />
                                    {form.data.elements
                                        .slice()
                                        .sort((a, b) => a.zIndex - b.zIndex)
                                        .map((element) => (
                                            <div
                                                key={element.id}
                                                onPointerDown={(event) =>
                                                    beginInteraction(
                                                        "drag",
                                                        event,
                                                        element,
                                                    )
                                                }
                                                onDoubleClick={(event) => {
                                                    event.stopPropagation();
                                                    if (element.type === "text")
                                                        setEditingId(
                                                            element.id,
                                                        );
                                                }}
                                                className={`absolute touch-none select-none ${selectedId === element.id ? "ring-2 ring-primary ring-offset-1" : "hover:ring-1 hover:ring-primary/60"}`}
                                                style={{
                                                    left: `${(element.x / CANVAS_WIDTH) * 100}%`,
                                                    top: `${(element.y / CANVAS_HEIGHT) * 100}%`,
                                                    width: `${(element.width / CANVAS_WIDTH) * 100}%`,
                                                    height: `${(element.height / CANVAS_HEIGHT) * 100}%`,
                                                    zIndex: element.zIndex,
                                                    transform: `rotate(${element.rotation}deg)`,
                                                    opacity:
                                                        element.style.opacity ??
                                                        1,
                                                }}
                                            >
                                                <div
                                                    className="h-full w-full"
                                                    style={{
                                                        color: element.style
                                                            .color,
                                                        fontFamily: element
                                                            .style.fontFamily
                                                            ? certificateFontFamilies[
                                                                  element.style
                                                                      .fontFamily
                                                              ]
                                                            : undefined,
                                                        fontSize: element.style
                                                            .fontSize
                                                            ? `${(element.style.fontSize / CANVAS_WIDTH) * 1000}%`
                                                            : undefined,
                                                        fontWeight:
                                                            element.style
                                                                .fontWeight,
                                                        fontStyle:
                                                            element.style
                                                                .fontStyle,
                                                        textDecoration:
                                                            element.style
                                                                .textDecoration,
                                                        textAlign:
                                                            element.style
                                                                .textAlign,
                                                        letterSpacing: element
                                                            .style.letterSpacing
                                                            ? `${element.style.letterSpacing}px`
                                                            : undefined,
                                                        lineHeight:
                                                            element.style
                                                                .lineHeight,
                                                        overflow: "hidden",
                                                    }}
                                                >
                                                    {element.type === "text" &&
                                                        (editingId ===
                                                        element.id ? (
                                                            <textarea
                                                                autoFocus
                                                                value={
                                                                    element.content ??
                                                                    ""
                                                                }
                                                                onChange={(
                                                                    change,
                                                                ) =>
                                                                    updateContent(
                                                                        element.id,
                                                                        change
                                                                            .target
                                                                            .value,
                                                                    )
                                                                }
                                                                onBlur={() =>
                                                                    setEditingId(
                                                                        null,
                                                                    )
                                                                }
                                                                onKeyDown={(
                                                                    event,
                                                                ) => {
                                                                    if (
                                                                        event.key ===
                                                                        "Escape"
                                                                    )
                                                                        setEditingId(
                                                                            null,
                                                                        );
                                                                }}
                                                                className="h-full w-full resize-none bg-background/80 p-1 text-inherit outline-none"
                                                            />
                                                        ) : (
                                                            <div className="h-full w-full whitespace-pre-wrap p-1">
                                                                {
                                                                    element.content
                                                                }
                                                            </div>
                                                        ))}
                                                    {element.type ===
                                                        "shape" && (
                                                        <ElementShape
                                                            element={element}
                                                        />
                                                    )}
                                                    {element.type === "image" &&
                                                        (element.src || element.asset) && (
                                                            <img
                                                                src={
                                                                    element.asset
                                                                        ? assetPreviews[element.asset] ?? element.src
                                                                        : element.src
                                                                }
                                                                alt="Certificate design artwork"
                                                                className="size-full object-contain"
                                                            />
                                                        )}
                                                </div>
                                                {selectedId === element.id && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            aria-label="Rotate selected element"
                                                            onPointerDown={(
                                                                event,
                                                            ) =>
                                                                beginInteraction(
                                                                    "rotate",
                                                                    event,
                                                                    element,
                                                                )
                                                            }
                                                            className="absolute left-1/2 top-0 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-background"
                                                        />
                                                        <button
                                                            type="button"
                                                            aria-label="Resize selected element"
                                                            onPointerDown={(
                                                                event,
                                                            ) =>
                                                                beginInteraction(
                                                                    "resize",
                                                                    event,
                                                                    element,
                                                                )
                                                            }
                                                            className="absolute bottom-0 right-0 size-3 translate-x-1/2 translate-y-1/2 rounded-sm border-2 border-primary bg-background"
                                                        />
                                                    </>
                                                )}
                                            </div>
                                        ))}
                                </div>
                            </div>
                        </section>

                        <aside className="border-t bg-background lg:border-l lg:border-t-0">
                            <div className="border-b px-4 py-3">
                                <h2 className="text-sm font-semibold">
                                    Properties
                                </h2>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    {selected
                                        ? `${selected.type === "text" ? "Text" : selected.type === "image" ? "Image" : "Shape"} selected`
                                        : "Select an element on the canvas."}
                                </p>
                            </div>
                            <div className="space-y-5 p-4">
                                <div className="grid gap-3">
                                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                                        Page
                                    </Label>
                                    <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
                                        Background color
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="color"
                                                value={
                                                    form.data.background_color
                                                }
                                                onChange={(change) =>
                                                    form.setData(
                                                        "background_color",
                                                        change.target.value,
                                                    )
                                                }
                                                className="size-9 cursor-pointer rounded-md border bg-transparent p-1"
                                            />
                                            <Input
                                                value={
                                                    form.data.background_color
                                                }
                                                onChange={(change) =>
                                                    form.setData(
                                                        "background_color",
                                                        change.target.value,
                                                    )
                                                }
                                                className="h-9 font-mono text-xs"
                                            />
                                        </div>
                                    </label>
                                </div>
                                {selected?.type === "text" && (
                                    <div className="grid gap-4 border-t pt-4">
                                        <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                                            Text
                                        </Label>
                                        <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
                                            Content
                                            <textarea
                                                value={selected.content ?? ""}
                                                onChange={(change) =>
                                                    updateContent(
                                                        selected.id,
                                                        change.target.value,
                                                    )
                                                }
                                                onDoubleClick={() =>
                                                    setEditingId(selected.id)
                                                }
                                                rows={4}
                                                className="rounded-md border bg-background px-3 py-2 text-sm text-foreground"
                                            />
                                        </label>
                                        <CertificateFontSelect
                                            id="selected-font"
                                            label="Font family"
                                            value={
                                                selected.style.fontFamily ??
                                                form.data.body_font
                                            }
                                            onChange={(font) =>
                                                updateStyle(selected.id, {
                                                    fontFamily: font,
                                                })
                                            }
                                        />
                                        <div className="grid grid-cols-2 gap-2">
                                            <label className="grid gap-1 text-xs text-muted-foreground">
                                                Size
                                                <input
                                                    type="number"
                                                    min="8"
                                                    max="120"
                                                    value={
                                                        selected.style
                                                            .fontSize ?? 18
                                                    }
                                                    onChange={(change) =>
                                                        updateStyle(
                                                            selected.id,
                                                            {
                                                                fontSize:
                                                                    Number(
                                                                        change
                                                                            .target
                                                                            .value,
                                                                    ),
                                                            },
                                                        )
                                                    }
                                                    className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-xs text-muted-foreground">
                                                Color
                                                <input
                                                    type="color"
                                                    value={
                                                        selected.style.color ??
                                                        form.data.accent_color
                                                    }
                                                    onChange={(change) =>
                                                        updateStyle(
                                                            selected.id,
                                                            {
                                                                color: change
                                                                    .target
                                                                    .value,
                                                            },
                                                        )
                                                    }
                                                    className="h-9 w-full cursor-pointer rounded-md border bg-transparent p-1"
                                                />
                                            </label>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={
                                                    selected.style
                                                        .fontWeight === "bold"
                                                        ? "secondary"
                                                        : "outline"
                                                }
                                                onClick={() =>
                                                    updateStyle(selected.id, {
                                                        fontWeight:
                                                            selected.style
                                                                .fontWeight ===
                                                            "bold"
                                                                ? "normal"
                                                                : "bold",
                                                    })
                                                }
                                            >
                                                Bold
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={
                                                    selected.style.fontStyle ===
                                                    "italic"
                                                        ? "secondary"
                                                        : "outline"
                                                }
                                                onClick={() =>
                                                    updateStyle(selected.id, {
                                                        fontStyle:
                                                            selected.style
                                                                .fontStyle ===
                                                            "italic"
                                                                ? "normal"
                                                                : "italic",
                                                    })
                                                }
                                            >
                                                Italic
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={
                                                    selected.style
                                                        .textDecoration ===
                                                    "underline"
                                                        ? "secondary"
                                                        : "outline"
                                                }
                                                onClick={() =>
                                                    updateStyle(selected.id, {
                                                        textDecoration:
                                                            selected.style
                                                                .textDecoration ===
                                                            "underline"
                                                                ? "none"
                                                                : "underline",
                                                    })
                                                }
                                            >
                                                Underline
                                            </Button>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <label className="grid gap-1 text-xs text-muted-foreground">
                                                Letter spacing
                                                <input
                                                    type="number"
                                                    value={
                                                        selected.style
                                                            .letterSpacing ?? 0
                                                    }
                                                    onChange={(change) =>
                                                        updateStyle(
                                                            selected.id,
                                                            {
                                                                letterSpacing:
                                                                    Number(
                                                                        change
                                                                            .target
                                                                            .value,
                                                                    ),
                                                            },
                                                        )
                                                    }
                                                    className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-xs text-muted-foreground">
                                                Line spacing
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    value={
                                                        selected.style
                                                            .lineHeight ?? 1.3
                                                    }
                                                    onChange={(change) =>
                                                        updateStyle(
                                                            selected.id,
                                                            {
                                                                lineHeight:
                                                                    Number(
                                                                        change
                                                                            .target
                                                                            .value,
                                                                    ),
                                                            },
                                                        )
                                                    }
                                                    className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
                                                />
                                            </label>
                                        </div>
                                        <div className="flex gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={
                                                    selected.style.textAlign ===
                                                    "left"
                                                        ? "secondary"
                                                        : "outline"
                                                }
                                                onClick={() =>
                                                    updateStyle(selected.id, {
                                                        textAlign: "left",
                                                    })
                                                }
                                            >
                                                Left
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={
                                                    selected.style.textAlign ===
                                                    "center"
                                                        ? "secondary"
                                                        : "outline"
                                                }
                                                onClick={() =>
                                                    updateStyle(selected.id, {
                                                        textAlign: "center",
                                                    })
                                                }
                                            >
                                                Center
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={
                                                    selected.style.textAlign ===
                                                    "right"
                                                        ? "secondary"
                                                        : "outline"
                                                }
                                                onClick={() =>
                                                    updateStyle(selected.id, {
                                                        textAlign: "right",
                                                    })
                                                }
                                            >
                                                Right
                                            </Button>
                                        </div>
                                    </div>
                                )}
                                {selected?.type === "shape" && (
                                    <div className="grid gap-3 border-t pt-4">
                                        <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                                            Shape appearance
                                        </Label>
                                        {selected.shape !== "line" && (
                                            <label className="grid gap-1 text-xs text-muted-foreground">
                                                Fill
                                                <input
                                                    type="color"
                                                    value={selected.style.fill?.startsWith("#") && selected.style.fill.length === 7 ? selected.style.fill : form.data.accent_color}
                                                    onChange={(change) => updateStyle(selected.id, { fill: change.target.value })}
                                                    className="h-9 w-full cursor-pointer rounded-md border bg-transparent p-1"
                                                />
                                            </label>
                                        )}
                                        <div className="grid grid-cols-2 gap-2">
                                            <label className="grid gap-1 text-xs text-muted-foreground">
                                                Border
                                                <input
                                                    type="color"
                                                    value={selected.style.borderColor ?? form.data.accent_color}
                                                    onChange={(change) => updateStyle(selected.id, { borderColor: change.target.value })}
                                                    className="h-9 w-full cursor-pointer rounded-md border bg-transparent p-1"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-xs text-muted-foreground">
                                                Thickness
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="24"
                                                    value={selected.style.borderWidth ?? 2}
                                                    onChange={(change) => updateStyle(selected.id, { borderWidth: Math.max(0, Number(change.target.value)) })}
                                                    className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
                                                />
                                            </label>
                                        </div>
                                    </div>
                                )}
                                {selected && (
                                    <div className="grid gap-3 border-t pt-4">
                                        <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                                            Transform
                                        </Label>
                                        <div className="grid grid-cols-2 gap-2">
                                            <label className="grid gap-1 text-xs text-muted-foreground">
                                                X
                                                <input
                                                    type="number"
                                                    value={Math.round(
                                                        selected.x,
                                                    )}
                                                    onChange={(change) =>
                                                        updateElement(
                                                            selected.id,
                                                            {
                                                                x: Number(
                                                                    change
                                                                        .target
                                                                        .value,
                                                                ),
                                                            },
                                                        )
                                                    }
                                                    className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-xs text-muted-foreground">
                                                Y
                                                <input
                                                    type="number"
                                                    value={Math.round(
                                                        selected.y,
                                                    )}
                                                    onChange={(change) =>
                                                        updateElement(
                                                            selected.id,
                                                            {
                                                                y: Number(
                                                                    change
                                                                        .target
                                                                        .value,
                                                                ),
                                                            },
                                                        )
                                                    }
                                                    className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-xs text-muted-foreground">
                                                Width
                                                <input
                                                    type="number"
                                                    min="24"
                                                    value={Math.round(
                                                        selected.width,
                                                    )}
                                                    onChange={(change) =>
                                                        updateElement(
                                                            selected.id,
                                                            {
                                                                width: Math.max(
                                                                    24,
                                                                    Number(
                                                                        change
                                                                            .target
                                                                            .value,
                                                                    ),
                                                                ),
                                                            },
                                                        )
                                                    }
                                                    className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
                                                />
                                            </label>
                                            <label className="grid gap-1 text-xs text-muted-foreground">
                                                Height
                                                <input
                                                    type="number"
                                                    min="18"
                                                    value={Math.round(
                                                        selected.height,
                                                    )}
                                                    onChange={(change) =>
                                                        updateElement(
                                                            selected.id,
                                                            {
                                                                height: Math.max(
                                                                    18,
                                                                    Number(
                                                                        change
                                                                            .target
                                                                            .value,
                                                                    ),
                                                                ),
                                                            },
                                                        )
                                                    }
                                                    className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
                                                />
                                            </label>
                                        </div>
                                        <label className="grid gap-1 text-xs text-muted-foreground">
                                            Rotation
                                            <input
                                                type="number"
                                                value={Math.round(
                                                    selected.rotation,
                                                )}
                                                onChange={(change) =>
                                                    updateElement(selected.id, {
                                                        rotation: Number(
                                                            change.target.value,
                                                        ),
                                                    })
                                                }
                                                className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
                                            />
                                        </label>
                                        <label className="grid gap-1 text-xs text-muted-foreground">
                                            Transparency
                                            <input
                                                type="range"
                                                min="0.1"
                                                max="1"
                                                step="0.05"
                                                value={
                                                    selected.style.opacity ?? 1
                                                }
                                                onChange={(change) =>
                                                    updateStyle(selected.id, {
                                                        opacity: Number(
                                                            change.target.value,
                                                        ),
                                                    })
                                                }
                                            />
                                        </label>
                                    </div>
                                )}
                                {selected && (
                                    <div className="grid gap-2 border-t pt-4">
                                        <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                                            Layers
                                        </Label>
                                        <div className="grid grid-cols-2 gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    changeLayer("backmost")
                                                }
                                            >
                                                Send to back
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    changeLayer("front")
                                                }
                                            >
                                                Bring to front
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    changeLayer("back")
                                                }
                                            >
                                                Send backward
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    changeLayer("forward")
                                                }
                                            >
                                                Bring forward
                                            </Button>
                                        </div>
                                        <div className="flex gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={duplicateSelected}
                                            >
                                                Duplicate
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="destructive"
                                                onClick={deleteSelected}
                                            >
                                                Delete
                                            </Button>
                                        </div>
                                        <p className="text-[11px] text-muted-foreground">
                                            Shortcuts: Delete, Ctrl/Cmd+D,
                                            Ctrl/Cmd+C, Ctrl/Cmd+V. Double-click
                                            text to edit inline.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </aside>
                    </div>
                </form>
                <section className="border-t bg-background px-4 py-6 sm:px-6">
                    <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 className="text-sm font-semibold">
                                Issued certificates
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                {eligibleCount} eligible attendees ·{" "}
                                {issuedCount} issued
                            </p>
                        </div>
                        {certificates.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {certificates.slice(0, 4).map((certificate) => (
                                    <Button
                                        key={certificate.id}
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        asChild
                                    >
                                        <a
                                            href={certificate.url}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            {certificate.name}
                                        </a>
                                    </Button>
                                ))}
                            </div>
                        )}
                    </div>
                </section>
                <section className="border-t bg-muted/20 px-4 py-6 sm:px-6">
                    <div className="mx-auto w-full max-w-6xl space-y-4">
                        <div className="flex flex-wrap items-end justify-between gap-4">
                            <div>
                                <h2 className="text-sm font-semibold">
                                    Certificate recipients
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    {certificateStats.registered} registered · {certificateStats.eligible} eligible · {certificateStats.issued} issued · {certificateStats.pending} pending
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={!canIssueCertificates || isIssuingRecipients}
                                    onClick={issueAllEligibleRecipients}
                                >
                                    {isIssuingRecipients ? "Issuing certificates…" : "Issue all eligible"}
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={!canIssueCertificates || selectedRecipients.length === 0 || isIssuingRecipients}
                                    onClick={issueSelectedRecipients}
                                >
                                    Issue selected ({selectedRecipients.length})
                                </Button>
                                <Input
                                    defaultValue={recipientFilters.search}
                                    placeholder="Search name or email"
                                    className="h-9 w-52"
                                    onKeyDown={(key) => {
                                        if (key.key === "Enter") {
                                            key.preventDefault();
                                            router.get(window.location.pathname, {
                                                ...recipientFilters,
                                                search: key.currentTarget.value,
                                                page: 1,
                                            }, { preserveState: true, preserveScroll: true });
                                        }
                                    }}
                                />
                                <select
                                    value={recipientFilters.eligibility}
                                    onChange={(change) =>
                                        router.get(window.location.pathname, {
                                            ...recipientFilters,
                                            eligibility: change.target.value,
                                            page: 1,
                                        }, { preserveState: true, preserveScroll: true })
                                    }
                                    className="h-9 rounded-md border bg-background px-2 text-xs"
                                >
                                    <option value="all">All eligibility</option>
                                    <option value="eligible">Eligible</option>
                                    <option value="not_eligible">Not eligible</option>
                                </select>
                                <select
                                    value={recipientFilters.issuance}
                                    onChange={(change) =>
                                        router.get(window.location.pathname, {
                                            ...recipientFilters,
                                            issuance: change.target.value,
                                            page: 1,
                                        }, { preserveState: true, preserveScroll: true })
                                    }
                                    className="h-9 rounded-md border bg-background px-2 text-xs"
                                >
                                    <option value="all">All issuance</option>
                                    <option value="issued">Issued</option>
                                    <option value="pending">Pending</option>
                                </select>
                            </div>
                        </div>
                        <div className="overflow-x-auto rounded-lg border bg-background">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                                    <tr>
                                        <th className="w-10 px-3 py-2 font-medium" />
                                        <th className="px-3 py-2 font-medium">Attendee</th>
                                        <th className="px-3 py-2 font-medium">Registration</th>
                                        <th className="px-3 py-2 font-medium">Attendance</th>
                                        <th className="px-3 py-2 font-medium">Eligibility</th>
                                        <th className="px-3 py-2 font-medium">Certificate</th>
                                        <th className="px-3 py-2 font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {recipientDirectory.data.map((recipient) => (
                                        <tr key={recipient.id}>
                                            <td className="px-3 py-3">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedRecipients.includes(recipient.id)}
                                                    disabled={!recipient.issue_url}
                                                    onChange={() => toggleRecipient(recipient.id)}
                                                    aria-label={`Select ${recipient.name}`}
                                                />
                                            </td>
                                            <td className="px-3 py-3">
                                                <div className="font-medium">{recipient.name}</div>
                                                <div className="text-xs text-muted-foreground">{recipient.email}</div>
                                            </td>
                                            <td className="px-3 py-3 capitalize">{recipient.registration_status}</td>
                                            <td className="px-3 py-3">{recipient.attendance_status === "attended" ? "Checked in" : "Not checked in"}</td>
                                            <td className="px-3 py-3">
                                                <span className={recipient.eligibility_status === "eligible" ? "text-emerald-600" : "text-muted-foreground"}>
                                                    {recipient.eligibility_status === "eligible" ? "Eligible" : "Not eligible"}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3">
                                                <Button type="button" size="sm" variant="outline" asChild>
                                                        <a href={recipient.preview_url} target="_blank" rel="noreferrer">
                                                            {recipient.certificate_number ?? "Preview"}
                                                        </a>
                                                </Button>
                                                <div className="mt-1 text-xs capitalize text-muted-foreground">{recipient.certificate_status}</div>
                                            </td>
                                            <td className="space-x-1 px-3 py-3">
                                                {recipient.issue_url && (
                                                    <Button type="button" size="sm" onClick={() => router.post(recipient.issue_url!, {}, { preserveScroll: true })}>
                                                        Issue
                                                    </Button>
                                                )}
                                                {recipient.reissue_url && (
                                                    <Button type="button" size="sm" variant="outline" onClick={() => window.confirm("Reissue this certificate? The current certificate will be kept as history.") && router.post(recipient.reissue_url!, {}, { preserveScroll: true })}>
                                                        Reissue
                                                    </Button>
                                                )}
                                                {recipient.revoke_url && (
                                                    <Button type="button" size="sm" variant="destructive" onClick={() => {
                                                        const reason = window.prompt("Reason for revocation:");
                                                        if (reason?.trim()) {
                                                            router.post(recipient.revoke_url!, { reason }, { preserveScroll: true });
                                                        }
                                                    }}>
                                                        Revoke
                                                    </Button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                    {recipientDirectory.data.length === 0 && (
                                        <tr>
                                            <td colSpan={7} className="px-3 py-8 text-center text-sm text-muted-foreground">
                                                No recipients match these filters.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {recipientDirectory.last_page > 1 && (
                            <div className="flex flex-wrap gap-2">
                                {recipientDirectory.links.map((link) => (
                                    <Button
                                        key={link.label}
                                        type="button"
                                        size="sm"
                                        variant={link.active ? "default" : "outline"}
                                        disabled={!link.url}
                                        onClick={() => link.url && router.get(link.url, {}, { preserveState: true, preserveScroll: true })}
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </section>
            </main>
        </>
    );
}
