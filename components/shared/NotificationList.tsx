import type { Notice } from "@/hooks/useNotifications";

interface NotificationListProps {
  items: Notice[];
}

const dateFormat = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default function NotificationList({ items }: NotificationListProps) {
  return (
    <ul className="divide-y divide-pink-100">
      {items.map((item) => (
        <li key={item.id} className="py-3 break-words">
          <p className="font-semibold">{item.title}</p>
          <p className="mt-1 text-sm">{item.message}</p>
          <p className="mt-1 text-xs text-stone-600">
            <time dateTime={item.created_at}>
              {dateFormat.format(new Date(item.created_at))}
            </time>
            {!item.is_read && " · Unread"}
          </p>
        </li>
      ))}
    </ul>
  );
}
