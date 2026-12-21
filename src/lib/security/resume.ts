export const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_RESUME_EXTENSIONS = [".pdf", ".doc", ".docx"] as const;
export type AllowedResumeExt = (typeof ALLOWED_RESUME_EXTENSIONS)[number];

export const ALLOWED_RESUME_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export function getResumeExtension(fileName: string): AllowedResumeExt | null {
  const lower = fileName.trim().toLowerCase();
  for (const ext of ALLOWED_RESUME_EXTENSIONS) {
    if (lower.endsWith(ext)) {
      return ext;
    }
  }
  return null;
}

export function isAllowedResumeMimeType(mimeType: string): boolean {
  const normalized = mimeType.trim().toLowerCase();
  return (ALLOWED_RESUME_MIME_TYPES as readonly string[]).includes(normalized);
}

/**
 * Inspect leading file magic bytes to defeat disguised executables or renamed files.
 * - PDF: starts with "%PDF-" (25 50 44 46 2D)
 * - DOC (OLE2 Compound File): D0 CF 11 E0 A1 B1 1A E1
 * - DOCX (ZIP archive): 50 4B 03 04 (or 50 4B 05 06 / 50 4B 07 08)
 */
export function hasValidResumeMagicBytes(
  bytes: Uint8Array,
  expectedExt: AllowedResumeExt
): boolean {
  if (bytes.length < 8) return false;

  if (expectedExt === ".pdf") {
    return (
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d
    );
  }

  if (expectedExt === ".doc") {
    return (
      bytes[0] === 0xd0 &&
      bytes[1] === 0xcf &&
      bytes[2] === 0x11 &&
      bytes[3] === 0xe0 &&
      bytes[4] === 0xa1 &&
      bytes[5] === 0xb1 &&
      bytes[6] === 0x1a &&
      bytes[7] === 0xe1
    );
  }

  if (expectedExt === ".docx") {
    const isPk = bytes[0] === 0x50 && bytes[1] === 0x4b;
    const isZipSig =
      (bytes[2] === 0x03 && bytes[3] === 0x04) ||
      (bytes[2] === 0x05 && bytes[3] === 0x06) ||
      (bytes[2] === 0x07 && bytes[3] === 0x08);
    return isPk && isZipSig;
  }

  return false;
}

/** Build a randomized storage object path inside the private 'resumes' bucket. */
export function buildResumeStoragePath(
  ownerFolderId: string,
  ext: AllowedResumeExt
): string {
  const safeOwner = ownerFolderId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeOwner) {
    throw new Error("Invalid resume owner identifier.");
  }
  const cleanExt = ext.startsWith(".") ? ext.slice(1) : ext;
  return `${safeOwner}/${globalThis.crypto.randomUUID()}.${cleanExt}`;
}
