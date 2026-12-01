import Image from "next/image";

export function ReferencePhoto({
  src,
  alt,
  className,
  fullSizeSrc = src,
}: {
  src: string;
  alt: string;
  className: string;
  fullSizeSrc?: string;
}) {
  return (
    <a
      href={fullSizeSrc}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${alt} — open full-size image`}
      className={`block overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 ${className}`}
    >
      <Image
        src={src}
        alt={alt}
        width={640}
        height={420}
        unoptimized
        className="h-full w-full object-contain"
      />
    </a>
  );
}
