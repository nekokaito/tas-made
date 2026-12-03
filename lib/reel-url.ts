const reelOrigin = "https://www.instagram.com";

export function normalizeReelUrl(input: string): string | null {
  const match =
    /^https:\/\/(?:www\.)?instagram\.com\/(?:[A-Za-z0-9_](?:[A-Za-z0-9_.]{0,28}[A-Za-z0-9_])?\/)?reel\/([A-Za-z0-9_-]{1,64})\/?(?:[?#].*)?$/i.exec(
      input.trim(),
    );
  return match ? `${reelOrigin}/reel/${match[1]}/` : null;
}
