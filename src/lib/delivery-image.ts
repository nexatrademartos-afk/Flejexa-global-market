
export const MAX_COURIER_ORIGINAL_IMAGE_BYTES = 20 * 1024 * 1024;
export const TARGET_COURIER_IMAGE_BYTES = 90 * 1024;
export const MAX_COURIER_IMAGE_BYTES = 150 * 1024;
export const MAX_COURIER_IMAGE_DIMENSION = 1200;

const JPEG_QUALITIES = [0.88, 0.8, 0.72, 0.64, 0.56, 0.48];

export async function compressCourierProfilePhoto(file: File): Promise<Blob> {
  if (!["image/jpeg", "image/png"].includes(file.type)) {
    throw new Error("Choose a JPG or PNG profile photo.");
  }

  if (file.size > MAX_COURIER_ORIGINAL_IMAGE_BYTES) {
    throw new Error("The original profile photo must be 20 MB or smaller.");
  }

  if (typeof createImageBitmap !== "function") {
    throw new Error("Your browser cannot process this image. Please try another browser.");
  }

  let bitmap: ImageBitmap;

  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("The profile photo could not be opened. Please choose another image.");
  }

  try {
    const scale = Math.min(
      1,
      MAX_COURIER_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height),
    );

    let width = Math.max(1, Math.round(bitmap.width * scale));
    let height = Math.max(1, Math.round(bitmap.height * scale));
    let smallestBlob: Blob | null = null;

    for (let resizeAttempt = 0; resizeAttempt < 7; resizeAttempt++) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Your browser could not process this profile photo.");
      }

      // JPEG has no transparency, so use a white background.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);

      for (const quality of JPEG_QUALITIES) {
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (result) => {
              if (result) resolve(result);
              else reject(new Error("Profile photo compression failed."));
            },
            "image/jpeg",
            quality,
          );
        });

        if (blob.type !== "image/jpeg") {
          throw new Error("JPEG compression is not supported by this browser.");
        }

        if (!smallestBlob || blob.size < smallestBlob.size) {
          smallestBlob = blob;
        }

        if (blob.size <= TARGET_COURIER_IMAGE_BYTES) {
          return blob;
        }
      }

      width = Math.max(1, Math.round(width * 0.8));
      height = Math.max(1, Math.round(height * 0.8));
    }

    if (smallestBlob && smallestBlob.size <= MAX_COURIER_IMAGE_BYTES) {
      return smallestBlob;
    }

    throw new Error(
      "This profile photo is still larger than 150 KB after compression. Please choose another photo.",
    );
  } finally {
    bitmap.close();
  }
        }
