import { useRef, useState, type ChangeEvent, type DragEvent, type Ref } from 'react';
import { CheckCircle2, FilePlus2, UploadCloud } from 'lucide-react';
import { cn } from '@/lib/utils';

export function FileDropzone({
    accept,
    disabled = false,
    fileName,
    id,
    name,
    inputRef,
    onFileChange,
    description = 'Drop a file here or click to browse',
}: {
    accept?: string;
    disabled?: boolean;
    fileName?: string | null;
    id?: string;
    name?: string;
    inputRef?: Ref<HTMLInputElement>;
    onFileChange?: (file: File | null, input: HTMLInputElement) => void;
    description?: string;
}) {
    const fallbackInputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [selectedFileName, setSelectedFileName] = useState<string | null>(
        fileName ?? null,
    );

    const chooseFile = (file: File | null) => {
        const input = fallbackInputRef.current;

        if (input) {
            if (file !== null) {
                const transfer = new DataTransfer();
                transfer.items.add(file);
                input.files = transfer.files;
            }
            setSelectedFileName(file?.name ?? null);
            onFileChange?.(file, input);
        }
    };

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0] ?? null;
        setSelectedFileName(file?.name ?? null);
        onFileChange?.(file, event.target);
    };

    const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
        event.preventDefault();
        setIsDragging(false);

        if (!disabled) {
            chooseFile(event.dataTransfer.files?.[0] ?? null);
        }
    };

    return (
        <label
            htmlFor={id}
            onDragEnter={(event) => {
                event.preventDefault();
                if (!disabled) setIsDragging(true);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
                'group relative flex min-h-32 w-full min-w-0 max-w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-muted-foreground/30 bg-muted/20 px-3 py-5 text-center transition-all sm:px-6',
                'hover:border-primary/60 hover:bg-primary/5',
                isDragging && 'border-primary bg-primary/10 ring-4 ring-primary/10',
                disabled && 'cursor-not-allowed opacity-60',
            )}
        >
            <input
                ref={(node) => {
                    fallbackInputRef.current = node;
                    if (typeof inputRef === 'function') inputRef(node);
                    else if (inputRef) inputRef.current = node;
                }}
                id={id}
                name={name}
                type="file"
                accept={accept}
                disabled={disabled}
                aria-label={fileName || selectedFileName ? 'Replace selected file' : 'Add a file'}
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                onChange={handleChange}
            />
            <span className="mb-3 grid size-11 place-items-center rounded-full border bg-background text-primary shadow-sm transition-transform group-hover:scale-105">
                {fileName || selectedFileName ? (
                    <CheckCircle2 className="size-5 text-emerald-600" />
                ) : isDragging ? (
                    <UploadCloud className="size-5" />
                ) : (
                    <FilePlus2 className="size-5" />
                )}
            </span>
            <span className="text-sm font-medium">
                {fileName || selectedFileName
                    ? 'Replace selected file'
                    : 'Add a file'}
            </span>
            <span className="mt-1 block w-full min-w-0 max-w-full break-all text-xs text-muted-foreground">
                {fileName || selectedFileName || description}
            </span>
        </label>
    );
}
