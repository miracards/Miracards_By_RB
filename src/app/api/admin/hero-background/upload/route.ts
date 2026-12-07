import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { requireAdminSession } from "@/lib/adminAuth";
import { HERO_BACKGROUND_VARIANTS, type HeroBackgroundVariant } from "@/lib/heroBackgrounds";

export const runtime = "nodejs";

const s3 = new S3Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

const BUCKET = process.env.AWS_BUCKET_NAME!;
const S3_BASE = process.env.NEXT_PUBLIC_S3_BASE_URL!;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const FILE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function isVariant(value: FormDataEntryValue | null): value is HeroBackgroundVariant {
  return typeof value === "string" && HERO_BACKGROUND_VARIANTS.some(variant => variant.key === value);
}

async function inspectImage(file: File) {
  const buffer = Buffer.from(await file.arrayBuffer());
  const metadata = await sharp(buffer).metadata();
  return { buffer, metadata };
}

export async function POST(req: NextRequest) {
  let authResult: Awaited<ReturnType<typeof requireAdminSession>>;
  try {
    authResult = await requireAdminSession();
  } catch (authError) {
    console.error("Hero background upload admin session check failed:", authError);
    return NextResponse.json(
      { error: "Could not verify your admin session. Sign in again and retry." },
      { status: 500 },
    );
  }
  const { error } = authResult;
  if (error) return error;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch (requestError) {
    console.error("Hero background upload request could not be read:", requestError);
    return NextResponse.json(
      { error: "Could not read the image upload. Make sure it is under 10 MB and try again." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  const variant = formData.get("variant");

  if (!(file instanceof File) || !isVariant(variant)) {
    return NextResponse.json({ error: "A supported image and hero image slot are required" }, { status: 400 });
  }
  if (!FILE_EXTENSIONS[file.type]) {
    return NextResponse.json({ error: "Choose a JPG, PNG, or WebP image" }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "Image must be between 1 byte and 10 MB" }, { status: 400 });
  }

  let image: Awaited<ReturnType<typeof inspectImage>>;
  try {
    image = await inspectImage(file);
  } catch (imageError) {
    console.error("Hero background image could not be processed:", imageError);
    return NextResponse.json({ error: "Could not process this image. Try saving it again as JPG, PNG, or WebP." }, { status: 400 });
  }

  const { buffer, metadata } = image;
  if (!metadata?.width || !metadata.height) {
    return NextResponse.json({ error: "Could not read the image dimensions" }, { status: 400 });
  }

  const key = `hero-backgrounds/${variant}-${randomUUID()}.${FILE_EXTENSIONS[file.type]}`;
  try {
    await s3.send(new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: buffer,
      ContentType: file.type,
      CacheControl: "public, max-age=31536000, immutable",
    }));
  } catch (uploadError) {
    console.error("Hero background S3 upload failed:", uploadError);
    const errorName = uploadError instanceof Error ? uploadError.name : "UnknownError";
    return NextResponse.json(
      { error: `Image upload failed (${errorName}). Check the storage configuration and try again.` },
      { status: 500 },
    );
  }

  return NextResponse.json({
    image: {
      url: `${S3_BASE}/${key}`,
      width: metadata.width,
      height: metadata.height,
    },
  });
}
