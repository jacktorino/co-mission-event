const bannerUploadTargetSize = 1_700_000;
const maximumEventImageSourceSize = 25 * 1024 * 1024;

export async function prepareEventImageUpload(
    file: File,
    targetSize = bannerUploadTargetSize,
): Promise<File> {
    if (file.size > maximumEventImageSourceSize) {
        throw new Error('Choose an image smaller than 25 MB.');
    }

    if (file.size <= targetSize) {
        return file;
    }

    const objectUrl = URL.createObjectURL(file);

    try {
        const image = new Image();
        image.src = objectUrl;
        await image.decode();

        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');

        if (!context) {
            throw new Error('This image could not be prepared for upload.');
        }

        let scale = Math.min(
            1,
            2560 / Math.max(image.naturalWidth, image.naturalHeight),
        );

        for (let resizeAttempt = 0; resizeAttempt < 5; resizeAttempt += 1) {
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(
                1,
                Math.round(image.naturalHeight * scale),
            );
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);

            for (const quality of [0.9, 0.84, 0.78, 0.72, 0.66]) {
                const blob = await new Promise<Blob>((resolve, reject) => {
                    canvas.toBlob(
                        (result) => {
                            if (result) {
                                resolve(result);
                            } else {
                                reject(
                                    new Error(
                                        'This image could not be prepared for upload.',
                                    ),
                                );
                            }
                        },
                        'image/webp',
                        quality,
                    );
                });

                if (blob.size <= targetSize) {
                    const baseName = file.name.replace(/\.[^.]+$/, '');

                    return new File(
                        [blob],
                        `${baseName || 'event-image'}.webp`,
                        {
                            type: 'image/webp',
                            lastModified: Date.now(),
                        },
                    );
                }
            }

            scale *= 0.82;
        }

        throw new Error(
            'This image could not be reduced enough to upload. Choose a smaller image.',
        );
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}
