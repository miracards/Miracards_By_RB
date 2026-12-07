import mongoose, { Schema, Document, Model } from "mongoose";
import type { HeroBackgroundAsset, HeroBackgrounds } from "@/lib/heroBackgrounds";

interface IHeroSettings extends Document {
  key: string;
  backgrounds: HeroBackgrounds;
}

const HeroBackgroundAssetSchema = new Schema<HeroBackgroundAsset>(
  {
    url: { type: String, required: true },
    width: { type: Number, required: true, min: 1 },
    height: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const HeroBackgroundsSchema = new Schema(
  {
    desktop: { type: HeroBackgroundAssetSchema, required: true },
    tabletLandscape: { type: HeroBackgroundAssetSchema, required: true },
    tabletPortrait: { type: HeroBackgroundAssetSchema, required: true },
    mobile: { type: HeroBackgroundAssetSchema, required: true },
  },
  { _id: false },
);

const HeroSettingsSchema = new Schema<IHeroSettings>(
  {
    key: { type: String, required: true, unique: true, default: "home" },
    backgrounds: { type: HeroBackgroundsSchema, required: true },
  },
  { timestamps: true },
);

const HeroSettings: Model<IHeroSettings> =
  mongoose.models.HeroSettings || mongoose.model<IHeroSettings>("HeroSettings", HeroSettingsSchema);

export default HeroSettings;
