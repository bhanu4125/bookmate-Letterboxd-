import { z } from "zod";
import { ApiError } from "@/lib/api";
import { connectDatabase } from "@/lib/db/connection";
import {
  ContentReportModel,
  type ReportReason,
  type ReportStatus,
  type ReportTargetType,
} from "@/lib/db/models/contentReport";

export const createReportSchema = z.object({
  targetType: z.enum(["review", "comment", "list", "quote", "user"]),
  targetId: z.string().trim().min(1).max(120),
  reason: z.enum(["spam", "harassment", "spoilers", "inappropriate", "copyright", "other"]),
  details: z.string().trim().max(500).optional().default(""),
});

export const updateReportStatusSchema = z.object({
  status: z.enum(["open", "reviewing", "resolved", "dismissed"]),
  moderatorNote: z.string().trim().max(500).optional(),
});

export interface ContentReportItem {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  moderatorNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReportStore {
  create(input: {
    reporterId: string;
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    details: string;
  }): Promise<ContentReportItem>;
  findDuplicate(
    reporterId: string,
    targetType: ReportTargetType,
    targetId: string
  ): Promise<ContentReportItem | null>;
  list(filter?: { status?: ReportStatus; limit?: number }): Promise<ContentReportItem[]>;
  updateStatus(
    id: string,
    status: ReportStatus,
    moderatorNote?: string
  ): Promise<ContentReportItem | null>;
}

const mongooseReportStore: ReportStore = {
  async create(input) {
    await connectDatabase();
    const doc = await ContentReportModel.create({
      reporterId: input.reporterId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      details: input.details,
      status: "open",
      moderatorNote: "",
    });
    return {
      id: String(doc._id),
      reporterId: doc.reporterId,
      targetType: doc.targetType as ReportTargetType,
      targetId: doc.targetId,
      reason: doc.reason as ReportReason,
      details: doc.details ?? "",
      status: doc.status as ReportStatus,
      moderatorNote: doc.moderatorNote ?? "",
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    };
  },
  async findDuplicate(reporterId, targetType, targetId) {
    await connectDatabase();
    const doc = await ContentReportModel.findOne({
      reporterId,
      targetType,
      targetId,
    }).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      reporterId: doc.reporterId,
      targetType: doc.targetType as ReportTargetType,
      targetId: doc.targetId,
      reason: doc.reason as ReportReason,
      details: doc.details ?? "",
      status: doc.status as ReportStatus,
      moderatorNote: doc.moderatorNote ?? "",
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    };
  },
  async list(filter) {
    await connectDatabase();
    const query = filter?.status ? { status: filter.status } : {};
    const limit = Math.min(Math.max(filter?.limit ?? 50, 1), 100);
    const docs = await ContentReportModel.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return docs.map((doc) => ({
      id: String(doc._id),
      reporterId: doc.reporterId,
      targetType: doc.targetType as ReportTargetType,
      targetId: doc.targetId,
      reason: doc.reason as ReportReason,
      details: doc.details ?? "",
      status: doc.status as ReportStatus,
      moderatorNote: doc.moderatorNote ?? "",
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    }));
  },
  async updateStatus(id, status, moderatorNote) {
    await connectDatabase();
    const update: Record<string, unknown> = { status };
    if (moderatorNote !== undefined) {
      update.moderatorNote = moderatorNote;
    }
    const doc = await ContentReportModel.findByIdAndUpdate(id, update, {
      new: true,
    }).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      reporterId: doc.reporterId,
      targetType: doc.targetType as ReportTargetType,
      targetId: doc.targetId,
      reason: doc.reason as ReportReason,
      details: doc.details ?? "",
      status: doc.status as ReportStatus,
      moderatorNote: doc.moderatorNote ?? "",
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    };
  },
};

export function createInMemoryReportStore(): ReportStore {
  const items: ContentReportItem[] = [];
  let seq = 1;

  return {
    async create(input) {
      const now = new Date().toISOString();
      const item: ContentReportItem = {
        id: `rep_${seq++}`,
        reporterId: input.reporterId,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
        details: input.details,
        status: "open",
        moderatorNote: "",
        createdAt: now,
        updatedAt: now,
      };
      items.push(item);
      return { ...item };
    },
    async findDuplicate(reporterId, targetType, targetId) {
      const match = items.find(
        (item) =>
          item.reporterId === reporterId &&
          item.targetType === targetType &&
          item.targetId === targetId
      );
      return match ? { ...match } : null;
    },
    async list(filter) {
      const limit = Math.min(Math.max(filter?.limit ?? 50, 1), 100);
      return items
        .filter((item) => (!filter?.status ? true : item.status === filter.status))
        .slice(-limit)
        .reverse()
        .map((item) => ({ ...item }));
    },
    async updateStatus(id, status, moderatorNote) {
      const idx = items.findIndex((item) => item.id === id);
      const existing = items[idx];
      if (!existing) return null;
      const updated: ContentReportItem = {
        ...existing,
        status,
        moderatorNote: moderatorNote ?? existing.moderatorNote,
        updatedAt: new Date().toISOString(),
      };
      items[idx] = updated;
      return { ...updated };
    },
  };
}

export async function submitContentReport(
  reporterId: string,
  input: z.infer<typeof createReportSchema>,
  store: ReportStore = mongooseReportStore
): Promise<ContentReportItem> {
  const existing = await store.findDuplicate(reporterId, input.targetType, input.targetId);
  if (existing) {
    throw new ApiError("CONFLICT", "You have already reported this content.");
  }
  return store.create({
    reporterId,
    targetType: input.targetType,
    targetId: input.targetId,
    reason: input.reason,
    details: input.details ?? "",
  });
}

export async function listContentReports(
  filter?: { status?: ReportStatus; limit?: number },
  store: ReportStore = mongooseReportStore
): Promise<ContentReportItem[]> {
  return store.list(filter);
}

export async function updateContentReportStatus(
  id: string,
  input: z.infer<typeof updateReportStatusSchema>,
  store: ReportStore = mongooseReportStore
): Promise<ContentReportItem> {
  const updated = await store.updateStatus(id, input.status, input.moderatorNote);
  if (!updated) {
    throw new ApiError("NOT_FOUND", "Content report not found.");
  }
  return updated;
}
