// Upload size limits shared by the browser check and the server. A Server Action request may carry at most 6 MB
// (next.config.ts bodySizeLimit); larger uploads would fail before our code runs, so forms check the size first
// and every limit shown in the UI stays below that cap.
export const UPLOAD_LIMIT_BYTES = 5 * 1024 * 1024;
export const UPLOAD_LIMIT_LABEL = "5 MB";

type SizedFile = { name: string; size: number };

/** A clear message when the selected files together exceed the limit, otherwise null. Pure, unit-tested. */
export function uploadTooLarge(files: readonly SizedFile[], limit = UPLOAD_LIMIT_BYTES, label = UPLOAD_LIMIT_LABEL): string | null {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total <= limit) return null;
  const megabytes = (total / (1024 * 1024)).toFixed(1);
  return files.length === 1
    ? `${files[0].name} is ${megabytes} MB; the limit is ${label}. Choose a smaller file.`
    : `The selected files are ${megabytes} MB together; the limit is ${label}. Choose fewer or smaller files.`;
}

/** Browser-side check for a form's file input; returns the message to show, or null when the upload may go ahead. */
export function formUploadError(form: HTMLFormElement, field: string): string | null {
  const input = form.elements.namedItem(field);
  if (!(input instanceof HTMLInputElement) || !input.files) return null;
  return uploadTooLarge([...input.files]);
}
