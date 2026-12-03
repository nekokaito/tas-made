"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import SiteLoader from "@/components/shared/site-loader";
import { cmsApi } from "@/lib/cms/client";
import type { CmsReels, Reel } from "@/types/reel";
import CmsReelForm from "./CmsReelForm";

export default function CmsReelsManager() {
  const client = useQueryClient();
  const [editing, setEditing] = useState<Reel | null | undefined>();
  const [deleting, setDeleting] = useState<Reel | null>(null);
  const [notice, setNotice] = useState("");
  const list = useQuery({
    queryKey: ["cms", "reels"],
    queryFn: () => cmsApi<CmsReels>("reels"),
    retry: false,
  });
  const remove = useMutation({
    mutationFn: (id: string) => cmsApi(`reels/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["cms", "reels"] });
      setDeleting(null);
      setNotice("Reel deleted.");
    },
  });

  if (list.isPending) return <SiteLoader label="Loading reels…" />;

  return (
    <section className="space-y-5" aria-labelledby="cms-reels-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="cms-reels-heading" className="text-2xl font-semibold">
          Reels
        </h1>
        <Button
          type="button"
          onClick={() => setEditing(null)}
          disabled={!list.data}
        >
          <Plus aria-hidden="true" /> Add reel
        </Button>
      </div>
      {notice && (
        <p role="status" className="text-sm text-[#5f4563]">
          {notice}
        </p>
      )}
      {list.isError && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-red-700">
            {list.error.message}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void list.refetch()}
          >
            Try again
          </Button>
        </div>
      )}
      {list.data &&
        (list.data.reels.length ? (
          <ul className="divide-y rounded-xl border bg-white">
            {list.data.reels.map((reel) => {
              const product = list.data.products.find(
                ({ id }) => id === reel.product_id,
              );
              return (
                <li
                  key={reel.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0 space-y-1">
                    <a
                      href={reel.instagram_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block break-all text-sm font-medium underline underline-offset-2"
                    >
                      {reel.instagram_url}
                    </a>
                    <p className="text-sm text-muted-foreground">
                      {reel.is_published ? "Published" : "Draft"} · Order{" "}
                      {reel.display_order}
                      {product && ` · ${product.name}`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEditing(reel)}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-red-700"
                      onClick={() => {
                        remove.reset();
                        setDeleting(reel);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-xl border bg-white p-6 text-sm text-muted-foreground">
            No reels yet. Add an Instagram Reel URL to get started.
          </p>
        ))}

      <Dialog
        open={editing !== undefined}
        onOpenChange={(open) => {
          if (!open) setEditing(undefined);
        }}
      >
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogTitle>{editing ? "Edit reel" : "Add reel"}</DialogTitle>
          <DialogDescription>
            Use a public Instagram Reel with embedding enabled.
          </DialogDescription>
          {editing !== undefined && list.data && (
            <CmsReelForm
              key={editing?.id ?? "new"}
              reel={editing}
              products={list.data.products}
              onSaved={() => {
                setEditing(undefined);
                setNotice("Reel saved.");
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogTitle className="text-lg font-semibold">
            Delete this reel?
          </AlertDialogTitle>
          <AlertDialogDescription className="mt-2 break-all text-sm text-muted-foreground">
            {deleting?.instagram_url} will be removed from Tas Made.
          </AlertDialogDescription>
          {remove.isError && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {remove.error.message}
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <AlertDialogCancel asChild>
              <Button variant="outline" disabled={remove.isPending}>
                Cancel
              </Button>
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={!deleting || remove.isPending}
              onClick={() => {
                if (deleting) remove.mutate(deleting.id);
              }}
            >
              {remove.isPending ? "Deleting…" : "Delete reel"}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
