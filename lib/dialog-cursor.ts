// The cursor owns its placement so late mounts also follow an open modal.
export function syncDialogCursor(cursor: HTMLElement) {
  const document = cursor.ownerDocument;
  const dialog = document.getElementById("purchase-bag");
  const target = dialog?.hasAttribute("open") ? dialog : document.body;
  if (cursor.parentElement !== target) target.appendChild(cursor);
}
