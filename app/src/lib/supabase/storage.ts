import { supabase } from './client';

const BUCKET_NAME = 'item-images';
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface UploadResult {
  url: string | null;
  error: string | null;
}

/**
 * Compress an image before upload using canvas
 * Returns a Blob ready for upload
 */
async function compressImageForUpload(
  file: File,
  maxWidth: number = 1280,
  maxHeight: number = 1280,
  quality: number = 0.8
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('Canvas not supported'));
        return;
      }

      let { width, height } = img;
      
      // Scale down if needed
      if (width > maxWidth) {
        height = (height * maxWidth) / width;
        width = maxWidth;
      }
      if (height > maxHeight) {
        width = (width * maxHeight) / height;
        height = maxHeight;
      }

      canvas.width = width;
      canvas.height = height;
      
      ctx.drawImage(img, 0, 0, width, height);
      
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Failed to compress image'));
          }
        },
        'image/webp',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };

    img.src = url;
  });
}

/**
 * Upload an image to Supabase Storage
 * NO base64 fallback - storage only for scalability
 */
export async function uploadImage(
  file: File,
  folder: string = 'items',
  authenticatedUserId?: string
): Promise<UploadResult> {
  // Validate file type
  if (!ALLOWED_TYPES.includes(file.type)) {
    return {
      url: null,
      error: 'Invalid file type. Allowed: JPEG, PNG, WebP'
    };
  }

  try {
    const userId = authenticatedUserId || (await supabase.auth.getSession()).data.session?.user.id;
    if (!userId) return { url: null, error: 'Please log in to upload images.' };

    let uploadFile: File | Blob = file;
    
    // Compress images above 256KB to WebP to reduce mobile data usage and Storage egress.
    if (file.size > 256 * 1024) {
      try {
        const compressed = await compressImageForUpload(file);
        // Only use the compressed version when it is smaller and non-empty.
        if (compressed.size > 0 && (compressed.size < file.size || file.size > MAX_FILE_SIZE)) {
          uploadFile = compressed;
        }
      } catch {
        // If compression fails and file is too large, reject
        if (file.size > MAX_FILE_SIZE) {
          return {
            url: null,
            error: 'File size exceeds 5MB limit and compression failed'
          };
        }
        // Otherwise continue with original file
      }
    }

    // Final size check
    if (uploadFile.size > MAX_FILE_SIZE) {
      return {
        url: null,
        error: 'File size exceeds 5MB limit'
      };
    }

    const contentType = uploadFile.type || file.type;
    const fileExt = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/^-+|-+$/g, '') || 'items';
    const fileName = `${userId}/${safeFolder}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(fileName, uploadFile, {
        cacheControl: '31536000', // 1 year cache for immutable images
        upsert: false,
        contentType
      });

    if (error) {
      console.error('Storage upload error:', error);
      
      // Provide specific error messages based on error type
      let errorMessage = 'Upload failed';
      
      // Check error code or message for specific issues
      // Supabase storage errors may have statusCode property
      const statusCode = (error as unknown as { statusCode?: number }).statusCode;
      const message = error.message.toLowerCase();
      
      if (statusCode === 403 || message.includes('policies') || message.includes('policy') || message.includes('permission') || message.includes('denied')) {
        errorMessage = 'Upload permission denied. Please log in to upload images.';
      } else if (statusCode === 413 || message.includes('size') || message.includes('too large') || message.includes('payload')) {
        errorMessage = 'File size exceeds the limit';
      } else if (statusCode === 415 || message.includes('type') || message.includes('mime') || message.includes('format')) {
        errorMessage = 'Invalid file type';
      } else if (message.includes('bucket') || message.includes('not found')) {
        errorMessage = 'Storage configuration error. Please contact support.';
      } else {
        errorMessage = `Upload failed: ${error.message}`;
      }
      
      return {
        url: null,
        error: errorMessage
      };
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(data.path);

    return {
      url: urlData.publicUrl,
      error: null
    };
  } catch (err) {
    console.error('Upload error:', err);
    return {
      url: null,
      error: err instanceof Error ? err.message : 'Upload failed'
    };
  }
}

/**
 * Upload multiple images to Supabase Storage
 * Returns only successfully uploaded URLs
 */
export async function uploadImages(
  files: File[],
  folder: string = 'items',
  maxImages: number = 6,
  authenticatedUserId?: string
): Promise<{ urls: string[]; errors: string[] }> {
  const limitedFiles = files.slice(0, maxImages);
  const urls: string[] = [];
  const errors: string[] = [];

  // Three concurrent uploads keep mobile submission responsive without flooding Storage.
  for (let offset = 0; offset < limitedFiles.length; offset += 3) {
    const batch = limitedFiles.slice(offset, offset + 3);
    const results = await Promise.all(batch.map(file => uploadImage(file, folder, authenticatedUserId)));
    for (const result of results) {
      if (result.url) urls.push(result.url);
      if (result.error) errors.push(result.error);
    }
  }
  return { urls, errors };
}

/**
 * Delete an image from Supabase Storage
 */
export async function deleteImage(url: string): Promise<boolean> {
  try {
    // Skip if not a valid Supabase storage URL
    if (!url || !url.includes('supabase')) {
      return false;
    }

    // Extract path from URL
    const urlObj = new URL(url);
    const path = urlObj.pathname.split(`/storage/v1/object/public/${BUCKET_NAME}/`)[1];

    if (!path) {
      console.warn('Could not extract path from URL:', url);
      return false;
    }

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([path]);

    if (error) {
      console.error('Delete error:', error);
      return false;
    }

    return true;
  } catch (err) {
    console.error('Delete error:', err);
    return false;
  }
}

/**
 * Delete multiple images from storage
 */
export async function deleteImages(urls: string[]): Promise<number> {
  let deleted = 0;
  for (const url of urls) {
    if (await deleteImage(url)) {
      deleted++;
    }
  }
  return deleted;
}

/**
 * Get optimized image URL with size parameters
 * Uses Supabase image transformation when available
 */
export function getOptimizedImageUrl(url: string, width: number = 400): string {
  if (!url) return '';
  
  // Add Supabase image transformation parameters
  if (url.includes('supabase.co/storage')) {
    // Use Supabase image transformation API
    const transformUrl = url.replace(
      '/storage/v1/object/public/',
      '/storage/v1/render/image/public/'
    );
    const separator = transformUrl.includes('?') ? '&' : '?';
    return `${transformUrl}${separator}width=${width}&quality=80`;
  }
  
  // For Unsplash images
  if (url.includes('unsplash.com')) {
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}w=${width}&q=80`;
  }
  
  return url;
}

/**
 * Get thumbnail URL for listing cards
 */
export function getThumbnailUrl(url: string): string {
  return getOptimizedImageUrl(url, 300);
}

/**
 * Get full-size URL for detail pages
 */
export function getFullSizeUrl(url: string): string {
  return getOptimizedImageUrl(url, 1200);
}

/**
 * Validate if URL is a proper storage URL (not base64)
 */
export function isValidStorageUrl(url: string): boolean {
  if (!url) return false;
  return url.startsWith('http://') || url.startsWith('https://');
}
