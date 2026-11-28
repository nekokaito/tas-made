"use client";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { authRequest } from "@/lib/auth/client";

export default function SignOut() {
  const router = useRouter();
  const cache = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => authRequest("session", { method: "DELETE" }),
    onSuccess: () => {
      cache.removeQueries({ queryKey: ["customer"] });
      cache.removeQueries({ queryKey: ["cms"] });
      router.replace("/login");
      router.refresh();
    },
  });
  return (
    <div>
      <button
        type="button"
        disabled={mutation.isPending}
        onClick={() => mutation.mutate()}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#d9bfce] px-5 py-2 text-sm text-[#794b6b] hover:bg-[#f3e6ef] disabled:opacity-50"
      >
        <LogOut size={16} aria-hidden="true" />
        {mutation.isPending ? "Signing out..." : "Sign out"}
      </button>
      {mutation.error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {mutation.error.message}
        </p>
      )}
    </div>
  );
}
