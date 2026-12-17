export interface SaveFileResult {
  saved: boolean;
  fileName?: string;
}

interface FileSystemWritable {
  write: (data: Blob) => Promise<void>;
  close: () => Promise<void>;
}

interface FileSystemHandle {
  name: string;
  createWritable: () => Promise<FileSystemWritable>;
}

interface SavePickerWindow extends Window {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<FileSystemHandle>;
}

export async function saveBinaryFileWeb(
  bytes: Uint8Array,
  suggestedFilename: string,
  ext: 'docx' | 'pdf',
): Promise<SaveFileResult> {
  const mime =
    ext === 'docx'
      ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      : 'application/pdf';
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mime });

  const pickerWindow = window as SavePickerWindow;
  if (typeof pickerWindow.showSaveFilePicker === 'function') {
    try {
      const handle = await pickerWindow.showSaveFilePicker({
        suggestedName: suggestedFilename,
        types: [
          {
            description:
              ext === 'docx' ? 'Microsoft Word Document (.docx)' : 'PDF Document (.pdf)',
            accept: { [mime]: [`.${ext}`] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return { saved: true, fileName: handle.name || suggestedFilename };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { saved: false };
      }
      // Fall back to standard browser download if picker is blocked (e.g. iframe / insecure context)
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = suggestedFilename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { saved: true, fileName: suggestedFilename };
}
