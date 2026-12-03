interface PdfPageImage {
  image: Blob;
  width: number;
  height: number;
}

const a4Width = 595.276;
const a4Height = 841.89;

export function a4ImagePdf(pages: PdfPageImage[]) {
  if (!pages.length) throw new Error("The receipt has no pages.");
  const parts: BlobPart[] = [];
  const offsets = [0];
  let size = 0;

  // Structural PDF strings are ASCII, so their lengths are their byte offsets.
  function append(part: string | Blob) {
    parts.push(part);
    size += typeof part === "string" ? part.length : part.size;
  }

  function object(body: string, stream?: Blob | string) {
    const id = offsets.length;
    offsets.push(size);
    append(`${id} 0 obj\n${body}`);
    if (stream !== undefined) {
      append("\nstream\n");
      append(stream);
      append("\nendstream");
    }
    append("\nendobj\n");
  }

  append("%PDF-1.4\n");
  object("<< /Type /Catalog /Pages 2 0 R >>");
  const pageIds = pages.map((_, index) => `${3 + index * 3} 0 R`);
  object(
    `<< /Type /Pages /Kids [${pageIds.join(" ")}] /Count ${pages.length} >>`,
  );
  for (const [index, { image, width, height }] of pages.entries()) {
    const page = 3 + index * 3;
    object(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${a4Width} ${a4Height}] /Resources << /XObject << /Im0 ${page + 1} 0 R >> >> /Contents ${page + 2} 0 R >>`,
    );
    object(
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.size} >>`,
      image,
    );
    const draw = `q\n${a4Width} 0 0 ${a4Height} 0 0 cm\n/Im0 Do\nQ`;
    object(`<< /Length ${draw.length} >>`, draw);
  }
  const start = size;
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1))
    append(`${String(offset).padStart(10, "0")} 00000 n \n`);
  append(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`,
  );
  return new Blob(parts, { type: "application/pdf" });
}
