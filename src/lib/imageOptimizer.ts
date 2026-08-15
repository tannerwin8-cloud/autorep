/**
 * Image Optimizer Utility
 * Compresses and converts images to WebP before upload
 */

/**
 * Optimizes an image file (Resize & Convert to WebP)
 * @param file The original image file
 * @param maxWidth Max width in pixels (default 1280)
 * @param quality Quality from 0 to 1 (default 0.7)
 * @returns A Promise resolving to a Blob (WebP) or the original File if optimization fails @returns
 */
export async function optimizeImage(
  file: File,
  maxWidth: number = 1024,
  quality: number = 0.6
): Promise<Blob | File> {
  // If browser doesn't support canvas or it's not an image, return original
  if (!file.type.startsWith('image/')) return file;

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Calculate new dimensions
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx || !canvas) {
          resolve(file); // Fallback
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Convert to WebP
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              resolve(file);
            }
          },
          'image/webp',
          quality
        );
      };

      img.onerror = () => resolve(file);
      img.src = event.target?.result as string;
    };

    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}
