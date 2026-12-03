import { createLucideIcon } from "lucide-react";

/*
 * Circle Fading Play from Lucide 1.57.0 (ISC License).
 * Copyright (c) 2026 Lucide Icons and Contributors
 *
 * Permission to use, copy, modify, and/or distribute this software for any
 * purpose with or without fee is hereby granted, provided that the above
 * copyright notice and this permission notice appear in all copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
 * WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
 * MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
 * ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
 * WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
 * ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
 * OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 */
const CircleFadingPlay = createLucideIcon("CircleFadingPlay", [
  ["path", { d: "M12 2a10 10 0 0 1 7.38 16.75", key: "right-arc" }],
  [
    "path",
    {
      d: "M9 9.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997A1 1 0 0 1 9 14.996z",
      key: "play",
    },
  ],
  ["path", { d: "M2.5 8.875a10 10 0 0 0-.5 3", key: "left-arc" }],
  ["path", { d: "M2.83 16a10 10 0 0 0 2.43 3.4", key: "lower-left-arc" }],
  ["path", { d: "M4.636 5.235a10 10 0 0 1 .891-.857", key: "upper-left-arc" }],
  ["path", { d: "M8.644 21.42a10 10 0 0 0 7.631-.38", key: "bottom-arc" }],
]);

export default CircleFadingPlay;
