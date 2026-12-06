// The cursor owns its placement so late mounts also follow an open modal.
export function syncDialogCursor(cursor: HTMLElement) {
  const document = cursor.ownerDocument;
  const target =
    document.activeElement?.closest("dialog:modal") ??
    document.querySelector("dialog:modal") ??
    document.body;
  if (cursor.parentElement !== target) target.appendChild(cursor);
}
