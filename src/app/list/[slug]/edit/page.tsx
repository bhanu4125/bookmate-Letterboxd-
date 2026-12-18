import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ListEditorClient } from "@/components/list/ListEditorClient";
import { ApiError } from "@/lib/api";
import { requireUser } from "@/lib/auth/guards";
import { isDatabaseConfigured } from "@/lib/db/config";
import { getListBySlug } from "@/lib/services/listService";

/**
 * List editor page — `/list/[slug]/edit`.
 *
 * Owner-only: anonymous visitors redirect to sign-in (returning
 * here after), non-owners 404. Renders `ListEditorClient` with
 * metadata, add-by-search, and the drag-and-drop builder.
 */

export const dynamic = "force-dynamic";

interface EditListPageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: EditListPageProps): Promise<Metadata> {
  return { title: `Edit ${params.slug.replace(/-/g, " ")}` };
}

export default async function EditListPage({ params }: EditListPageProps) {
  if (!isDatabaseConfigured) {
    notFound();
  }

  const user = await requireUser(`/list/${params.slug}/edit`);

  let list;
  try {
    list = await getListBySlug(params.slug, user.id);
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  if (list.ownerId !== user.id) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">
          <Link href={list.listUrl} className="hover:text-accent-blue">
            {list.title}
          </Link>{" "}
          / Edit
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">Edit list</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Published at{" "}
          <Link href={list.listUrl} className="text-accent-blue hover:text-ink">
            {list.listUrl}
          </Link>
        </p>
      </header>
      <div className="mt-6">
        <ListEditorClient initialList={list} />
      </div>
    </main>
  );
}
