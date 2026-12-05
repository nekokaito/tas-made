interface CmsUnreadBadgeProps {
  count?: number;
}

export default function CmsUnreadBadge({ count }: CmsUnreadBadgeProps) {
  if (!count) return null;
  return (
    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#6c4c85] px-1.5 py-0.5 text-[10px] leading-none font-semibold tabular-nums text-white ring-1 ring-white/75">
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">{count} unread</span>
    </span>
  );
}
