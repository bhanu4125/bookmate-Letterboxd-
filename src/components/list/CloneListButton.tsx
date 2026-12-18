"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { CloneListModal } from "./CloneListModal";
import type { PublicReadingList } from "@/lib/db/models/readingList";
import { postJson } from "@/lib/api/client";

/**
 * CloneListButton — the detail-page entry point for cloning.
 *
 * Opens `CloneListModal`; on confirm it posts to
 * `/api/lists/[slug]/clone` and navigates to the new list. Signed-out
 * viewers still see the button (cloning requires auth, so the API
 * answers 401 and the modal surfaces the failure) — hosts can hide
 * it via `disabled` when they know the viewer is anonymous.
 */
export function CloneListButton({
  list,
  disabled = false,
}: {
  list: PublicReadingList;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        ⧉ Clone list
      </Button>
      <CloneListModal
        open={open}
        onClose={() => setOpen(false)}
        source={list}
        onClone={async (options) => {
          const clone = await postJson<PublicReadingList>(
            `/api/lists/${encodeURIComponent(list.slug)}/clone`,
            options,
          );
          setOpen(false);
          router.push(clone.listUrl);
          router.refresh();
        }}
      />
    </>
  );
}
