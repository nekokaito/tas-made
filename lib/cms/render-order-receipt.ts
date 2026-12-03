import { display } from "@/lib/cms/client";
import type { OrderReceipt } from "@/lib/cms/order-receipt";
import { a4ImagePdf } from "@/lib/cms/receipt-pdf-file";

const width = 794;
const height = 1123;
const margin = 48;
const paperWidth = width - 2 * margin;
const bottom = height - 66;
const bodyFont = 'Arial, "Noto Sans Bengali", "Nirmala UI", sans-serif';
const itemColumns = [paperWidth - 294, 54, 120, 120];
const itemHeadings = ["Item", "Qty", "Unit price", "Amount"];

function wrapText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
) {
  const lines: string[] = [];
  const graphemes = new Intl.Segmenter();
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (context.measureText(next).width <= maxWidth) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const { segment } of graphemes.segment(word)) {
        if (line && context.measureText(line + segment).width > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += segment;
      }
    }
    lines.push(line);
  }
  return lines;
}

function pageImage(canvas: HTMLCanvasElement) {
  return new Promise<{ image: Blob; width: number; height: number }>(
    (resolve, reject) => {
      canvas.toBlob(
        (image) => {
          if (!image) {
            reject(new Error("The receipt page could not be encoded."));
            return;
          }
          resolve({ image, width: canvas.width, height: canvas.height });
        },
        "image/jpeg",
        0.94,
      );
    },
  );
}

export async function renderOrderReceipt(receipt: OrderReceipt) {
  const { order, items, transactionId } = receipt;
  const brandFont =
    getComputedStyle(document.body).getPropertyValue("--font-loubag").trim() ||
    "Georgia";
  const logo = new Image();
  logo.src = "/tas-logo.png";
  await Promise.all([
    logo.decode(),
    document.fonts.load(`400 32px ${brandFont}`, "Tas Made"),
  ]);

  const logoMark = document.createElement("canvas");
  const logoHeight = 43;
  const logoWidth = (logoHeight * logo.naturalWidth) / logo.naturalHeight;
  logoMark.width = Math.ceil(logoWidth * 2);
  logoMark.height = logoHeight * 2;
  const logoContext = logoMark.getContext("2d");
  if (!logoContext)
    throw new Error("This browser could not render the receipt logo.");
  logoContext.drawImage(logo, 0, 0, logoMark.width, logoMark.height);
  const pixels = logoContext.getImageData(
    0,
    0,
    logoMark.width,
    logoMark.height,
  );
  for (let i = 0; i < pixels.data.length; i += 4) {
    const gray = Math.round(
      0.2126 * pixels.data[i] +
        0.7152 * pixels.data[i + 1] +
        0.0722 * pixels.data[i + 2],
    );
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = gray;
  }
  logoContext.putImageData(pixels, 0, 0);

  const pages: ReturnType<typeof pageImage>[] = [];
  let repeatItemHeadings = false;

  function makePage() {
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("This browser could not render the receipt.");
    context.scale(2, 2);
    context.textBaseline = "top";
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(logoMark, margin, margin, logoWidth, logoHeight);
    context.fillStyle = "#111111";
    const brandX = margin + 12 + logoWidth;
    context.font = `400 32px ${brandFont}`;
    context.fillText("Tas Made", brandX, margin + 5);
    context.font = `700 10px ${bodyFont}`;
    context.fillText("HANDMADE WITH LOVE", brandX, margin + 43);
    context.textAlign = "right";
    context.font = `700 16px ${bodyFont}`;
    context.fillText("Receipt", width - margin, margin + 12);
    context.textAlign = "left";
    return { canvas, context, y: 116 };
  }

  let page = makePage();

  function ensureSpace(space: number) {
    if (page.y + space <= bottom) return;
    pages.push(pageImage(page.canvas));
    page = makePage();
    if (repeatItemHeadings) tableHeader();
  }

  function row(
    values: string[],
    columns: number[],
    bold = false,
    alignNumbers = false,
  ) {
    const font = `${bold ? 700 : 400} 15px ${bodyFont}`;
    page.context.font = font;
    const lines = values.map((text, index) =>
      wrapText(page.context, text, columns[index] - 14),
    );
    const count = Math.max(...lines.map((cell) => cell.length));
    for (let line = 0; line < count; line++) {
      ensureSpace(20);
      page.context.fillStyle = "#111111";
      page.context.font = font;
      let x = margin;
      for (const [index, cell] of lines.entries()) {
        const alignedRight = alignNumbers && index > 0;
        page.context.textAlign = alignedRight ? "right" : "left";
        page.context.fillText(
          cell[line] ?? "",
          alignedRight ? x + columns[index] : x,
          page.y,
        );
        x += columns[index];
      }
      page.y += 20;
    }
    page.y += 4;
  }

  function rule() {
    page.context.fillStyle = "#bdbdbd";
    page.context.fillRect(margin, page.y, paperWidth, 1);
    page.y += 10;
  }

  function tableHeader() {
    row(itemHeadings, itemColumns, true, true);
    rule();
  }

  row(["Customer", order.customer_name], [165, paperWidth - 165]);
  row(["Email", order.customer_email || "-"], [165, paperWidth - 165]);
  row(["Phone", order.customer_phone], [165, paperWidth - 165]);
  row(["Delivery address", order.delivery_address], [165, paperWidth - 165]);
  row(["bKash transaction ID", transactionId ?? "-"], [165, paperWidth - 165]);
  page.y += 16;

  ensureSpace(57);
  tableHeader();
  repeatItemHeadings = true;
  for (const item of items) {
    row(
      [
        item.item_name,
        String(item.quantity),
        display(item.unit_price, "unit_price"),
        display(item.unit_price * item.quantity, "total_amount"),
      ],
      itemColumns,
      false,
      true,
    );
  }
  if (!items.length) row(["No items recorded"], [paperWidth]);
  repeatItemHeadings = false;

  ensureSpace(63);
  rule();
  const totalsColumns = [paperWidth - 246, 126, 120];
  row(
    ["", "Delivery", display(order.delivery_charge, "delivery_charge")],
    totalsColumns,
    false,
    true,
  );
  row(
    ["", "Total", display(order.total_amount, "total_amount")],
    totalsColumns,
    true,
    true,
  );

  pages.push(pageImage(page.canvas));
  return a4ImagePdf(await Promise.all(pages));
}
