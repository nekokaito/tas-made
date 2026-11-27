"use client";
import * as Alert from "@radix-ui/react-alert-dialog";
export const AlertDialog = Alert.Root;
export const AlertDialogTitle = Alert.Title;
export const AlertDialogDescription = Alert.Description;
export const AlertDialogCancel = Alert.Cancel;
export const AlertDialogAction = Alert.Action;
export function AlertDialogContent({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Alert.Portal>
      <Alert.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
      <Alert.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-white p-6 text-[#292336] shadow-xl">
        {children}
      </Alert.Content>
    </Alert.Portal>
  );
}
