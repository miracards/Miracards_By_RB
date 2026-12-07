import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/adminAuth";
import connectDB from "@/lib/mongodb";
import HeroSettings from "@/lib/models/HeroSettings";
import {
  DEFAULT_HERO_BACKGROUNDS,
  HERO_BACKGROUND_VARIANTS,
  type HeroBackgrounds,
} from "@/lib/heroBackgrounds";

function isBackgroundAsset(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const asset = value as Record<string, unknown>;
  return (
    typeof asset.url === "string" &&
    asset.url.length > 0 &&
    asset.url.length <= 2048 &&
    typeof asset.width === "number" &&
    Number.isInteger(asset.width) &&
    asset.width > 0 &&
    typeof asset.height === "number" &&
    Number.isInteger(asset.height) &&
    asset.height > 0
  );
}

function isHeroBackgrounds(value: unknown): value is HeroBackgrounds {
  if (typeof value !== "object" || value === null) return false;
  const backgrounds = value as Record<string, unknown>;
  return HERO_BACKGROUND_VARIANTS.every(({ key }) => isBackgroundAsset(backgrounds[key]));
}

export async function GET() {
  await connectDB();
  const settings = await HeroSettings.findOne({ key: "home" }).lean();

  return NextResponse.json(
    { backgrounds: settings?.backgrounds ?? DEFAULT_HERO_BACKGROUNDS },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(req: NextRequest) {
  const { error } = await requireAdminSession();
  if (error) return error;

  const body: unknown = await req.json();
  if (
    typeof body !== "object" ||
    body === null ||
    !("backgrounds" in body) ||
    !isHeroBackgrounds(body.backgrounds)
  ) {
    return NextResponse.json({ error: "Valid desktop, tablet, and mobile backgrounds are required" }, { status: 400 });
  }

  const backgrounds: HeroBackgrounds = {
    desktop: body.backgrounds.desktop,
    tabletLandscape: body.backgrounds.tabletLandscape,
    tabletPortrait: body.backgrounds.tabletPortrait,
    mobile: body.backgrounds.mobile,
  };

  await connectDB();
  const settings = await HeroSettings.findOneAndUpdate(
    { key: "home" },
    { $set: { backgrounds } },
    { upsert: true, new: true, runValidators: true },
  ).lean();

  return NextResponse.json({ backgrounds: settings?.backgrounds ?? backgrounds });
}
