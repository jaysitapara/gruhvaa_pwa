import "server-only";
import { connectDB } from "@/lib/db/connect";
import { EnquiryModel } from "@/models";
import { UserFacingError } from "@/lib/actions";
import { escapeRegex } from "@/lib/utils";
import type { EnquiryStatus } from "@/lib/validation/schemas";
import type { z } from "zod";
import type { enquirySchema } from "@/lib/validation/schemas";

export async function createEnquiry(input: z.output<typeof enquirySchema>, user: { id: string; mobile: string } | null) {
  await connectDB();
  const doc = await EnquiryModel.create({ ...input, user: user?.id ?? null, mobile: user?.mobile ?? "" });
  return doc;
}

export async function listEnquiries(opts: { status?: string; q?: string; page?: number }) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (opts.status && ["new", "contacted", "converted"].includes(opts.status)) filter.status = opts.status;
  if (opts.q) {
    const re = new RegExp(escapeRegex(opts.q.slice(0, 60)), "i");
    filter.$or = [{ name: re }, { city: re }, { mobile: re }];
  }
  const page = Math.max(1, opts.page ?? 1);
  const size = 50;
  const [docs, total, counts] = await Promise.all([
    EnquiryModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * size).limit(size).lean(),
    EnquiryModel.countDocuments(filter),
    EnquiryModel.aggregate<{ _id: EnquiryStatus; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  return {
    items: docs.map((d) => ({
      _id: String(d._id),
      user: d.user ? String(d.user) : null,
      name: d.name,
      mobile: d.mobile,
      city: d.city,
      propertyType: d.propertyType,
      budgetRange: d.budgetRange,
      preferredTime: d.preferredTime,
      message: d.message,
      status: d.status,
      notes: d.notes,
      createdAt: new Date(d.createdAt).toISOString(),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / size)),
    counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) as Partial<Record<EnquiryStatus, number>>,
  };
}

export async function updateEnquiryStatus(id: string, status: EnquiryStatus, notes: string | undefined, adminId: string) {
  await connectDB();
  const set: Record<string, unknown> = { status, handledBy: adminId };
  if (notes !== undefined) set.notes = notes;
  const doc = await EnquiryModel.findByIdAndUpdate(id, { $set: set }, { new: true }).select("name").lean();
  if (!doc) throw new UserFacingError("Enquiry not found.");
  return doc;
}

export async function newEnquiryCount() {
  await connectDB();
  return EnquiryModel.countDocuments({ status: "new" });
}
