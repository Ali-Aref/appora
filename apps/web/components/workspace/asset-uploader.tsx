'use client';

import { Alert, Button, cn, toast } from '@appora/ui';
import { createId } from '@appora/design-document';
import { ImageUp, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { addLocalAsset } from '@/lib/local/db';

export type UploadedAsset = {
  id: string;
  originalName: string;
  width: number;
  height: number;
  thumbnailUrl: string;
  contentUrl: string;
};

const MAX_BYTES = 20 * 1024 * 1024;

export function AssetUploader({
  workspaceId,
  projectId,
  folderId,
  tags = [],
  onUploaded,
  compact = false,
  label = 'Upload capture',
  multiple = false,
  localProjectId,
}: {
  workspaceId: string;
  projectId?: string;
  folderId?: string | null;
  tags?: string[];
  onUploaded?: (asset: UploadedAsset) => void;
  compact?: boolean;
  label?: string;
  multiple?: boolean;
  /** When set, bytes are stored in this browser's IndexedDB and never uploaded. */
  localProjectId?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  async function upload(file: File) {
    setLastFile(file);
    setError(null);
    if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(file.type)) {
      setError('Choose a PNG, JPEG or safe SVG file.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Captures must be 20MB or smaller.');
      return;
    }
    if (localProjectId) {
      if (!['image/png', 'image/jpeg'].includes(file.type)) {
        setError('Local-only projects accept PNG or JPEG captures.');
        return;
      }
      setBusy(true);
      try {
        const bitmap = await createImageBitmap(file).catch(() => null);
        const width = bitmap?.width ?? 0;
        const height = bitmap?.height ?? 0;
        bitmap?.close();
        const id = createId('ast');
        const objectUrl = URL.createObjectURL(file);
        await addLocalAsset({
          id,
          projectId: localProjectId,
          originalName: file.name || 'capture.png',
          mimeType: file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png',
          width,
          height,
          byteSize: file.size,
          blob: file,
          createdAt: new Date().toISOString(),
        });
        const asset: UploadedAsset = {
          id,
          originalName: file.name || 'capture.png',
          width,
          height,
          contentUrl: objectUrl,
          thumbnailUrl: objectUrl,
        };
        toast.success('Capture stored locally', {
          description: `${asset.originalName} stays in this browser.`,
        });
        onUploaded?.(asset);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Could not store the local capture.');
      } finally {
        setBusy(false);
      }
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.set('workspaceId', workspaceId);
      if (projectId) body.set('projectId', projectId);
      if (folderId) body.set('folderId', folderId);
      if (tags.length > 0) body.set('tags', tags.join(','));
      body.set('file', file);
      const response = await fetch('/api/v1/assets', { method: 'POST', body });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? `Upload failed (${response.status}).`);
      }
      const asset = payload.asset as UploadedAsset;
      if (payload.duplicate) {
        toast.info('Already in the library', {
          description: `${asset.originalName} · duplicate not stored again`,
        });
      } else {
        toast.success('Capture uploaded', {
          description: `${asset.originalName} · ${asset.width} × ${asset.height}`,
        });
      }
      onUploaded?.(asset);
      if (!onUploaded) router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  }

  function handleFiles(files: FileList | null) {
    const list = files ? [...files] : [];
    if (list.length === 0) return;
    if (multiple) {
      void (async () => {
        for (const file of list) await upload(file);
      })();
      return;
    }
    void upload(list[0]!);
  }

  return (
    <div className="space-y-2">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
        className={cn(
          'rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)] text-center transition-colors',
          dragging && 'border-[var(--accent)] bg-[var(--accent-soft)]',
          compact ? 'p-3' : 'p-5',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/svg+xml"
          multiple={multiple}
          className="sr-only"
          aria-label={label}
          onChange={(event) => {
            handleFiles(event.target.files);
            event.target.value = '';
          }}
        />
        <ImageUp
          aria-hidden
          className={cn('mx-auto text-[var(--subtle-foreground)]', compact ? 'size-4' : 'size-5')}
        />
        <p
          className={cn(
            'mt-2 font-medium text-[var(--foreground)]',
            compact ? 'text-[11px]' : 'text-[12px]',
          )}
        >
          {busy ? 'Validating and storing…' : label}
        </p>
        <p className="mt-0.5 text-[10px] text-[var(--muted-foreground)]">
          {multiple ? 'Select one or more PNG/JPEG/SVG files' : 'PNG, JPEG or safe SVG'} · up to
          20MB
        </p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="mt-2"
          loading={busy}
          onClick={() => inputRef.current?.click()}
        >
          Choose file
        </Button>
      </div>
      {error ? (
        <Alert variant="danger">
          <p>{error}</p>
          {lastFile ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-1"
              onClick={() => void upload(lastFile)}
            >
              <RefreshCw aria-hidden /> Retry upload
            </Button>
          ) : null}
        </Alert>
      ) : null}
    </div>
  );
}
