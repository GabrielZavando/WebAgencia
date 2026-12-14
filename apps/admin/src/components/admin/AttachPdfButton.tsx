'use client';

/**
 * AttachPdfButton — "Adjuntar PDF" entry point of the article editor.
 * Opens the media library in PDF mode and inserts the selected file as a
 * link node (filename → media.url) at the current cursor position, so the
 * attachment lives inside the Tiptap content instead of a separate field.
 */
import { useCallback, useState } from 'react';
import type { Editor } from '@tiptap/react';
import type { Media } from '@webastro/shared-types';
import { Button } from '@/components/ui/button';
import { MediaLibrary } from './media/MediaLibrary';

interface AttachPdfButtonProps {
  editor: Editor | null;
  saving: boolean;
}

export function AttachPdfButton({ editor, saving }: AttachPdfButtonProps) {
  const [libraryOpen, setLibraryOpen] = useState(false);

  const handleSelect = useCallback(
    (media: Media): void => {
      setLibraryOpen(false);
      if (!editor) {
        return;
      }
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: media.filename,
              marks: [{ type: 'link', attrs: { href: media.url } }],
            },
          ],
        })
        .run();
    },
    [editor],
  );

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setLibraryOpen(true)}
        disabled={saving}
      >
        Adjuntar PDF
      </Button>
      <MediaLibrary
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        mode="pdf"
        onSelect={handleSelect}
      />
    </>
  );
}
