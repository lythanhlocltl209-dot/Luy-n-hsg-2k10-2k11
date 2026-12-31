export interface DriveEmbedUrls {
  fileId: string;
  previewUrl: string;
  viewUrl: string;
}

const RAW_ID_REGEX = /^[a-zA-Z0-9_-]{15,80}$/;

/**
 * Safely extract a Google Drive file ID from common share formats:
 * - https://drive.google.com/file/d/<ID>/view?...
 * - https://drive.google.com/file/d/<ID>/preview
 * - https://drive.google.com/open?id=<ID>
 * - https://drive.google.com/uc?id=<ID>&export=download
 * - Raw <ID>
 */
export function extractGoogleDriveFileId(rawInput: string): string | null {
  const input = (rawInput ?? '').trim();
  if (!input) return null;

  if (RAW_ID_REGEX.test(input)) {
    return input;
  }

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase();
  if (!host.endsWith('google.com')) {
    return null;
  }

  // /file/d/<ID>/...
  const fileMatch = url.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{15,80})/);
  if (fileMatch) {
    return fileMatch[1];
  }

  // /open?id=<ID> or /uc?id=<ID>
  const idParam = url.searchParams.get('id')?.trim() ?? '';
  if (RAW_ID_REGEX.test(idParam)) {
    return idParam;
  }

  return null;
}

export function getDriveEmbedUrls(rawInput: string): DriveEmbedUrls | null {
  const fileId = extractGoogleDriveFileId(rawInput);
  if (!fileId) return null;
  const safeId = encodeURIComponent(fileId);
  return {
    fileId,
    previewUrl: `https://drive.google.com/file/d/${safeId}/preview`,
    viewUrl: `https://drive.google.com/file/d/${safeId}/view`,
  };
}

export const DRIVE_SHARING_REMINDER =
  'Lưu ý: Trên Google Drive hãy bật quyền chia sẻ "Bất kỳ ai có đường liên kết đều xem được" để học sinh phát video bình thường.';
