import { display } from "@/lib/cms/client";
import type { OrderReceipt } from "@/lib/cms/order-receipt";
import { a4ImagePdf } from "@/lib/cms/receipt-pdf-file";
import { productGridImageLoader } from "@/lib/product-images";

const width = 794,
  height = 1123,
  left = 32,
  right = width - left,
  bottom = height - 42;
const bodyFont = 'Arial, "Noto Sans Bengali", "Nirmala UI", sans-serif';
const palette = {
  paper: "#F7F6F9",
  ink: "#292329",
  plum: "#783654",
  muted: "#756A74",
  border: "#E2D2E3",
  tint: "#F1EAF2",
  band: "#EBDEEC",
  lavender: "#D0B1D1",
};
const icons = {
  customer: "M5 21v-2a7 5 0 0 1 14 0v2z M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z",
  pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  box: "M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7 5l10 5",
  calendar: "M4 5h16v16H4z M4 10h16 M8 2v6 M16 2v6",
  card: "M2 5h20v14H2z M2 10h20 M5 15h5",
};
type Context = CanvasRenderingContext2D;

function label(
  c: Context,
  value: string,
  x: number,
  y: number,
  size = 16,
  weight = 400,
  color: string = palette.ink,
  align: CanvasTextAlign = "left",
  maxWidth?: number,
) {
  c.font = `${weight} ${size}px ${bodyFont}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(value, x, y, maxWidth);
}
function panel(
  c: Context,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number | number[],
  fill: string,
  outline = false,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
  c.fillStyle = fill;
  c.fill();
  if (outline) {
    c.strokeStyle = palette.border;
    c.stroke();
  }
}
function icon(
  c: Context,
  name: keyof typeof icons,
  x: number,
  y: number,
  size = 20,
) {
  c.save();
  c.translate(x, y);
  c.scale(size / 24, size / 24);
  c.strokeStyle = palette.plum;
  c.lineWidth = 1.8;
  c.lineJoin = c.lineCap = "round";
  c.stroke(new Path2D(icons[name]));
  c.restore();
}

function wrapText(c: Context, value: string, max: number) {
  const lines: string[] = [];
  for (const paragraph of value.trim().split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (c.measureText(next).width <= max) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const { segment } of new Intl.Segmenter().segment(word)) {
        if (line && c.measureText(line + segment).width > max) {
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

async function loadImage(src: string, optional = false) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.referrerPolicy = "no-referrer";
  image.src = src;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      image.decode(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Receipt image timed out.")),
          6000,
        );
      }),
    ]);
    return image;
  } catch (error) {
    if (!optional) throw error;
    return null; // A missing catalog image must not prevent the download.
  } finally {
    clearTimeout(timer);
  }
}

function pageImage(canvas: HTMLCanvasElement) {
  return new Promise<{ image: Blob; width: number; height: number }>(
    (resolve, reject) =>
      canvas.toBlob(
        (image) =>
          image
            ? resolve({ image, width: canvas.width, height: canvas.height })
            : reject(new Error("The receipt page could not be encoded.")),
        "image/jpeg",
        0.92,
      ),
  );
}

export async function renderOrderReceipt({
  order,
  items,
  paymentMethod,
  transactionId,
}: OrderReceipt) {
  const brandFont =
    getComputedStyle(document.body).getPropertyValue("--font-loubag").trim() ||
    "Georgia";
  const thumbnails = new Map<string, HTMLImageElement | null>();
  const sources = new Set(
    items
      .map((item) => item.product?.image_url)
      .filter((src): src is string => Boolean(src)),
  );
  const [logo, graph, hem, flower] = await Promise.all([
    loadImage("/tas-logo.png"),
    loadImage("/receipt/graph-yarn.svg"),
    loadImage("/receipt/gingham.svg"),
    loadImage("/footer/crochet-pink-bloom.png"),
    document.fonts.load(`400 42px ${brandFont}`, "Tas Made"),
    Promise.all(
      Array.from(sources, async (src) => {
        if (
          !/^\/(?![\/\\])/.test(src) &&
          !/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(src)
        )
          return;
        thumbnails.set(
          src,
          await loadImage(productGridImageLoader({ src, width: 128 }), true),
        );
      }),
    ),
  ]);
  if (!logo || !graph || !hem || !flower)
    throw new Error("Receipt artwork is unavailable.");
  const pages: ReturnType<typeof pageImage>[] = [];

  function makePage(first: boolean) {
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const c = canvas.getContext("2d", { alpha: false });
    if (!c) throw new Error("This browser could not render the receipt.");
    c.scale(2, 2);
    c.textBaseline = "top";
    c.fillStyle = palette.paper;
    c.fillRect(0, 0, width, height);
    if (first && logo && graph) {
      c.drawImage(graph, width - 390, 0, 390, 144);
      const logoW = (76 * logo.naturalWidth) / logo.naturalHeight;
      c.drawImage(logo, left + 5, 30, logoW, 76);
      const brandX = left + logoW + 19;
      c.font = `400 42px ${brandFont}`;
      c.fillStyle = palette.plum;
      c.fillText("Tas Made", brandX, 40);
      c.letterSpacing = "2.6px";
      label(c, "HANDMADE WITH LOVE ♡", brandX + 2, 90, 10, 600, palette.plum);
      c.letterSpacing = "0px";
      panel(c, left, 157, 180, 58, 16, palette.band);
      label(c, "Receipt", left + 20, 165, 37, 600, palette.plum);
    } else {
      c.font = `400 26px ${brandFont}`;
      c.fillStyle = palette.plum;
      c.fillText("Tas Made", left, 32);
      label(
        c,
        `Receipt  ·  ${order.order_number}`,
        right,
        38,
        14,
        600,
        palette.plum,
        "right",
        420,
      );
    }
    return { canvas, c, y: first ? 270 : 85 };
  }
  let page = makePage(true);
  function advance() {
    pages.push(pageImage(page.canvas));
    page = makePage(false);
  }

  const orderLabel = `Order #${order.order_number}`;
  page.c.font = `600 17px ${bodyFont}`;
  const badgeWidth = Math.min(385, page.c.measureText(orderLabel).width + 60);
  panel(page.c, right - badgeWidth, 161, badgeWidth, 38, 19, palette.band);
  icon(page.c, "box", right - badgeWidth + 14, 170);
  label(
    page.c,
    orderLabel,
    right - 17,
    170,
    17,
    600,
    palette.plum,
    "right",
    badgeWidth - 52,
  );
  const date = display(order.created_at, "created_at");
  page.c.font = `400 15px ${bodyFont}`;
  icon(
    page.c,
    "calendar",
    right - page.c.measureText(date).width - 27,
    211,
    17,
  );
  label(page.c, date, right, 211, 15, 400, palette.muted, "right");

  type DetailLine = { value: string; caption?: string; gap: number };
  function field(
    caption: string,
    value: string | null | undefined,
    inline: boolean,
  ): DetailLine[] {
    if (!value?.trim()) return [];
    page.c.font = `400 15px ${bodyFont}`;
    const lines = wrapText(page.c, value, inline ? 236 : 305);
    return inline
      ? lines.map((value, i) => ({
          value,
          caption: i === 0 ? caption : "",
          gap: i === 0 ? 8 : 0,
        }))
      : [
          { value: "", caption, gap: 8 },
          ...lines.map((value) => ({ value, gap: 0 })),
        ];
  }
  const customer = [
    ...field("Name", order.customer_name, true),
    ...field("Email", order.customer_email, true),
    ...field("Phone", order.customer_phone, true),
  ];
  const delivery = [
    ...field("Address", order.delivery_address, false),
    ...field(
      paymentMethod && transactionId
        ? paymentMethod + " transaction ID"
        : "Payment method",
      transactionId || paymentMethod,
      false,
    ),
  ];
  function section(
    lines: DetailLine[],
    x: number,
    title: string,
    symbol: "customer" | "pin",
    count: number,
    blockHeight: number,
  ) {
    const { c, y } = page;
    icon(c, symbol, x + 10, y);
    label(c, title, x + 38, y + 1, 18, 600, palette.plum);
    panel(c, x, y + 33, 344, blockHeight, 16, palette.tint);
    let at = y + 43;
    for (const line of lines.splice(0, count)) {
      at += line.gap;
      if (line.caption) {
        const payment = symbol === "pin" && line.caption !== "Address";
        if (payment) icon(c, "card", x + 14, at, 15);
        label(
          c,
          line.caption,
          x + (payment ? 37 : 14),
          at,
          14,
          400,
          palette.muted,
        );
      }
      label(c, line.value, x + (symbol === "customer" ? 86 : 14), at, 15);
      at += 20;
    }
  }
  do {
    const capacity = Math.floor((bottom - page.y - 57) / 28);
    const measure = (lines: DetailLine[]) =>
      lines.slice(0, capacity).reduce((h, l) => h + 20 + l.gap, 23);
    const blockHeight = Math.max(measure(customer), measure(delivery));
    section(
      customer,
      left,
      "Customer Details",
      "customer",
      capacity,
      blockHeight,
    );
    section(
      delivery,
      right - 344,
      "Delivery Details",
      "pin",
      capacity,
      blockHeight,
    );
    page.c.fillStyle = palette.border;
    page.c.fillRect(width / 2, page.y, 1, blockHeight + 33);
    page.y += blockHeight + 67;
    if (customer.length || delivery.length) advance();
  } while (customer.length || delivery.length);

  function tableHeader() {
    const { c, y } = page;
    panel(c, left, y, right - left, 44, [16, 16, 0, 0], palette.band, true);
    label(c, "Item", left + 18, y + 13, 16, 600, palette.plum);
    label(c, "Qty", 437, y + 13, 16, 600, palette.plum, "center");
    label(c, "Unit price", 596, y + 13, 16, 600, palette.plum, "right");
    label(c, "Amount", right - 16, y + 13, 16, 600, palette.plum, "right");
    page.y += 44;
  }
  let needsHeader = true;
  function tablePage() {
    advance();
    tableHeader();
  }
  for (const item of items) {
    const image = item.product?.image_url
      ? thumbnails.get(item.product.image_url)
      : null;
    const nameX = left + (image ? 89 : 18);
    page.c.font = `400 16px ${bodyFont}`;
    const lines = wrapText(page.c, item.item_name, 403 - nameX);
    if (item.custom_order_id) lines.push("Custom order");
    if (needsHeader) {
      const firstRowHeight = Math.max(76, lines.length * 21 + 22);
      if (page.y + 44 + firstRowHeight > bottom) advance();
      tableHeader();
      needsHeader = false;
    }
    let start = 0;
    while (start < lines.length) {
      const wanted = Math.max(76, (lines.length - start) * 21 + 22);
      if (page.y + wanted > bottom && page.y > 129) tablePage();
      const count = Math.min(
        lines.length - start,
        Math.floor((bottom - page.y - 22) / 21),
      );
      const h = Math.max(76, count * 21 + 22);
      const { c, y } = page;
      c.strokeStyle = palette.border;
      c.beginPath();
      c.moveTo(left, y);
      c.lineTo(left, y + h);
      c.moveTo(right, y);
      c.lineTo(right, y + h);
      c.stroke();
      if (!start && image) {
        c.save();
        c.beginPath();
        c.roundRect(left + 12, y + (h - 56) / 2, 62, 56, 10);
        c.clip();
        const scale = Math.max(
          62 / image.naturalWidth,
          56 / image.naturalHeight,
        );
        const w = image.naturalWidth * scale,
          ih = image.naturalHeight * scale;
        c.drawImage(image, left + 43 - w / 2, y + (h - ih) / 2, w, ih);
        c.restore();
      }
      for (let i = 0; i < count; i++) {
        const custom = item.custom_order_id && start + i === lines.length - 1;
        label(
          c,
          lines[start + i],
          nameX,
          y + (h - count * 21) / 2 + i * 21,
          custom ? 12 : 16,
          400,
          custom ? palette.muted : palette.ink,
        );
      }
      if (!start) {
        const middle = y + (h - 18) / 2;
        label(
          c,
          String(item.quantity),
          437,
          middle,
          16,
          400,
          palette.ink,
          "center",
          48,
        );
        label(
          c,
          display(item.unit_price, "unit_price"),
          596,
          middle,
          16,
          400,
          palette.ink,
          "right",
          129,
        );
        label(
          c,
          display(item.unit_price * item.quantity, "total_amount"),
          right - 16,
          middle,
          16,
          400,
          palette.ink,
          "right",
          140,
        );
      }
      page.y += h;
      start += count;

      c.save();
      c.strokeStyle = palette.lavender;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(left + 14, page.y);
      c.lineTo(right - 14, page.y);
      c.stroke();
      c.restore();
    }
  }
  if (!items.length) {
    if (page.y + 92 > bottom) advance();
    tableHeader();
    label(page.c, "No items recorded", left + 16, page.y + 14);
    page.y += 48;
  }
  const summary = [
    ["Subtotal", display(order.subtotal, "subtotal")],
    ...(order.discount_amount
      ? [["Discount", "−" + display(order.discount_amount, "amount")]]
      : []),
    ["Delivery", display(order.delivery_charge, "delivery_charge")],
  ];
  const summaryHeight = summary.length * 26 + 70;
  // Keep the totals and thank-you together on the final sheet.
  if (page.y + summaryHeight + 151 > height) advance();
  panel(
    page.c,
    left,
    page.y,
    right - left,
    summaryHeight,
    [0, 0, 16, 16],
    palette.paper,
    true,
  );
  page.c.save();
  page.c.translate(left + 24, page.y + summaryHeight - 39);
  page.c.strokeStyle = palette.lavender;
  page.c.setLineDash([4, 4]);
  page.c.stroke(
    new Path2D(
      "M0 12C36 21 83-3 76-24c-3-10-16-9-19 0-8-12-20-7-17 3 6 23 46 43 74 25s41-14 65 3",
    ),
  );
  page.c.restore();
  page.y += 15;
  for (const [key, value] of summary) {
    label(page.c, key, 462, page.y, 15, 400, palette.muted);
    label(page.c, value, right - 17, page.y, 15, 400, palette.ink, "right");
    page.y += 26;
  }
  panel(page.c, 431, page.y, right - 443, 39, 20, palette.band);
  label(page.c, "Total", 462, page.y + 8, 20, 700, palette.plum);
  label(
    page.c,
    display(order.total_amount, "total_amount"),
    right - 23,
    page.y + 8,
    20,
    700,
    palette.plum,
    "right",
    189,
  );
  page.y += 60;
  const footerY = height - 176;
  const footerTop = Math.max(page.y, footerY);
  page.c.drawImage(hem, 0, height - 138, width, 138);
  page.c.drawImage(flower, 41, height - 115, 104, 104);
  label(
    page.c,
    "Thank you!",
    width / 2,
    footerTop,
    31,
    500,
    palette.ink,
    "center",
  );
  label(
    page.c,
    "For supporting handmade. ♡",
    width / 2,
    footerTop + 43,
    18,
    400,
    palette.plum,
    "center",
  );
  panel(page.c, width / 2 - 73, footerTop + 77, 146, 29, 15, palette.band);
  label(
    page.c,
    "Tas Made Team",
    width / 2,
    footerTop + 84,
    14,
    500,
    palette.plum,
    "center",
  );
  pages.push(pageImage(page.canvas));
  return a4ImagePdf(await Promise.all(pages));
}
