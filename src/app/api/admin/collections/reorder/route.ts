import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/adminAuth";
import connectDB from "@/lib/mongodb";
import Collection from "@/lib/models/Collection";

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(id => typeof id === "string");
}

export async function PATCH(req: NextRequest) {
  const { error } = await requireAdminSession();
  if (error) return error;

  const body: unknown = await req.json();
  if (
    typeof body !== "object" ||
    body === null ||
    !("collectionIds" in body) ||
    !isStringArray(body.collectionIds)
  ) {
    return NextResponse.json({ error: "collectionIds must be an array of collection IDs" }, { status: 400 });
  }

  const collectionIds = body.collectionIds;
  if (new Set(collectionIds).size !== collectionIds.length) {
    return NextResponse.json({ error: "Collection IDs must be unique" }, { status: 400 });
  }

  await connectDB();
  const existingCollections = await Collection.find({}).select("_id").lean();
  const existingIds = new Set(existingCollections.map(collection => collection._id.toString()));

  if (
    collectionIds.length !== existingIds.size ||
    collectionIds.some(id => !existingIds.has(id))
  ) {
    return NextResponse.json({ error: "Collection order does not match the current collections" }, { status: 400 });
  }

  if (collectionIds.length > 0) {
    await Collection.bulkWrite(collectionIds.map((id, sortOrder) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { sortOrder } },
      },
    })));
  }

  return NextResponse.json({ success: true });
}
