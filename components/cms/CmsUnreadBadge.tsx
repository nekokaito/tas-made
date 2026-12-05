interface CmsUnreadBadgeProps {
  count?: number;
}

export default function CmsUnreadBadge({ count }: CmsUnreadBadgeProps) {
  if (!count || count < 0) return null;

  const capped = count > 99;
  return (
    <span
      className={`inline-flex h-5 shrink-0 items-center justify-center rounded-full bg-[#6c4c85] text-[10px] leading-none font-semibold tabular-nums text-white ring-1 ring-white/75 ${capped ? "min-w-7 px-1" : "w-5"}`}
    >
      <span aria-hidden="true">{capped ? "99+" : count}</span>
      <span className="sr-only">{count} unread</span>
    </span>
  );
}
