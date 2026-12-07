import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { requireAdminSession } from "@/lib/adminAuth";
import { HERO_BACKGROUND_VARIANTS, type HeroBackgroundVariant } from "@/lib/heroBackgrounds";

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

export async function POST(req: NextRequest) {
  const { error } = await requireAdminSession();
  if (error) return error;

  const formData = await req.formData();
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

  const buffer = Buffer.from(await file.arrayBuffer());
  const metadata = await sharp(buffer).metadata().catch(() => null);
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
    return NextResponse.json({ error: "Image upload failed. Please try again." }, { status: 500 });
  }

  return NextResponse.json({
    image: {
      url: `${S3_BASE}/${key}`,
      width: metadata.width,
      height: metadata.height,
    },
  });
}
