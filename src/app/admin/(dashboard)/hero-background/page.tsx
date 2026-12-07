"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { AlertCircle, CheckCircle, Image as ImageIcon, RotateCcw, Save, Upload, X } from "lucide-react";
import {
  DEFAULT_HERO_BACKGROUNDS,
  HERO_BACKGROUND_VARIANTS,
  type HeroBackgroundAsset,
  type HeroBackgrounds,
  type HeroBackgroundVariant,
} from "@/lib/heroBackgrounds";

const GOLD = "#C9A227";
const NAVY = "#0B1D3A";
const BORDER = "#E7DFD4";
const MAX_FILE_SIZE = 10 * 1024 * 1024;

type Status = { type: "success" | "error"; message: string } | null;

async function readJsonResponse<T>(response: Response, action: string): Promise<T> {
  const body = await response.text();
  try {
    return JSON.parse(body) as T;
  } catch {
    if (response.redirected) {
      throw new Error("Your admin session may have expired. Sign in again and retry.");
    }
    if (response.status === 413 && action === "Image upload") {
      throw new Error("The server rejected this image because it is too large. Compress it or choose a smaller image.");
    }
    throw new Error(
      `${action} failed with an unexpected server response (HTTP ${response.status}). Refresh the page and retry.`,
    );
  }
}

export default function HeroBackgroundAdminPage() {
  const [savedBackgrounds, setSavedBackgrounds] = useState<HeroBackgrounds>(DEFAULT_HERO_BACKGROUNDS);
  const [draftBackgrounds, setDraftBackgrounds] = useState<HeroBackgrounds>(DEFAULT_HERO_BACKGROUNDS);
  const [loading, setLoading] = useState(true);
  const [uploadingVariant, setUploadingVariant] = useState<HeroBackgroundVariant | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  useEffect(() => {
    if (!status) return;
    const timeout = window.setTimeout(() => setStatus(null), status.type === "error" ? 8000 : 4000);
    return () => window.clearTimeout(timeout);
  }, [status]);

  useEffect(() => {
    let active = true;
    fetch("/api/hero-background", { cache: "no-store" })
      .then(async (res) => {
        const data = await readJsonResponse<{ backgrounds?: HeroBackgrounds; error?: string }>(
          res,
          "Loading hero images",
        );
        if (!res.ok) throw new Error(data.error ?? "Unable to load saved hero images.");
        if (active && data.backgrounds) {
          setSavedBackgrounds(data.backgrounds);
          setDraftBackgrounds(data.backgrounds);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setStatus({
            type: "error",
            message: error instanceof Error ? error.message : "Unable to load saved hero images.",
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const hasChanges = HERO_BACKGROUND_VARIANTS.some(
    ({ key }) => draftBackgrounds[key].url !== savedBackgrounds[key].url,
  );

  const handleUpload = async (variant: HeroBackgroundVariant, file: File) => {
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      setStatus({
        type: "error",
        message: "Choose an image larger than 0 bytes and no larger than 10 MB.",
      });
      return;
    }

    setUploadingVariant(variant);
    setStatus(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("variant", variant);

      const res = await fetch("/api/admin/hero-background/upload", { method: "POST", body: formData });
      const data = await readJsonResponse<{ image?: HeroBackgroundAsset; error?: string }>(
        res,
        "Image upload",
      );
      if (!res.ok || !data.image) {
        throw new Error(data.error ?? "Image upload failed.");
      }

      setDraftBackgrounds(current => ({ ...current, [variant]: data.image }));
      const variantLabel = HERO_BACKGROUND_VARIANTS.find(item => item.key === variant)?.label ?? variant;
      setStatus({ type: "success", message: `${variantLabel} image uploaded. Save changes to publish it.` });
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof TypeError
          ? "Could not reach the image upload service. Check your connection and try again."
          : error instanceof Error
            ? error.message
            : "Image upload failed. Please try again.",
      });
    } finally {
      setUploadingVariant(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/hero-background", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backgrounds: draftBackgrounds }),
      });
      const data = await readJsonResponse<{ backgrounds?: HeroBackgrounds; error?: string }>(
        res,
        "Saving hero images",
      );
      if (!res.ok || !data.backgrounds) {
        throw new Error(data.error ?? "Could not save hero backgrounds.");
      }
      setSavedBackgrounds(data.backgrounds);
      setDraftBackgrounds(data.backgrounds);
      setStatus({ type: "success", message: "Homepage hero backgrounds saved." });
    } catch (error) {
      setStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Could not save hero backgrounds.",
      });
    } finally {
      setSaving(false);
    }
  };

  const discardChanges = () => {
    setDraftBackgrounds(savedBackgrounds);
    setStatus(null);
  };

  return (
    <div className={`hero-admin-page${hasChanges ? " has-changes" : ""}`}>
      <style>{`
        .hero-admin-page { padding: 32px; box-sizing: border-box; }
        .hero-variant-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
        .hero-variant-card {
          min-width: 0;
          background: #FFF;
          border: 1px solid ${BORDER};
          border-radius: 16px;
          padding: 20px;
          box-shadow: 0 4px 20px rgba(11,29,58,0.02);
        }
        .hero-preview {
          position: relative;
          height: 220px;
          overflow: hidden;
          border-radius: 10px;
          background: #F5F2EC;
          margin: 16px 0;
        }
        .hero-upload-label {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px 14px;
          border: 1px solid ${BORDER};
          border-radius: 9px;
          background: #FFF;
          color: ${NAVY};
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }
        .hero-save-bar {
          position: fixed;
          left: 260px;
          right: 0;
          bottom: 0;
          z-index: 900;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 12px 24px;
          background: ${NAVY};
          color: #FFF;
          box-shadow: 0 -4px 18px rgba(11,29,58,0.16);
        }
        .hero-admin-page.has-changes { padding-bottom: 112px; }
        @media (max-width: 1024px) {
          .hero-save-bar { left: 0; }
        }
        @media (max-width: 760px) {
          .hero-admin-page { padding: 16px; }
          .hero-admin-page.has-changes { padding-bottom: 112px; }
          .hero-variant-grid { grid-template-columns: 1fr; }
          .hero-save-bar { padding: 12px 16px; }
        }
      `}</style>

      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: NAVY, margin: "0 0 6px" }}>Hero Background</h1>
        <p style={{ fontSize: 14, color: "#5F5F5F", margin: 0 }}>
          Preview and update the homepage hero image for each screen size. Uploading previews the image; Save Changes publishes it.
        </p>
      </div>

      {status && (
        <div
          role={status.type === "error" ? "alert" : "status"}
          style={{
            position: "fixed",
            top: 20,
            right: 16,
            zIndex: 1100,
            width: "min(420px, calc(100vw - 32px))",
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
            padding: "12px 16px",
            borderRadius: 10,
            border: `1px solid ${status.type === "error" ? "#FED7D7" : "#BBF7D0"}`,
            background: status.type === "error" ? "#FFF5F5" : "#F0FDF4",
            color: status.type === "error" ? "#C53030" : "#047857",
            fontSize: 13,
            lineHeight: 1.45,
            boxShadow: "0 8px 28px rgba(11,29,58,0.16)",
          }}
        >
          {status.type === "error" ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
          <span style={{ flex: 1 }}>{status.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setStatus(null)}
            style={{ display: "inline-flex", padding: 0, border: 0, background: "transparent", color: "inherit", cursor: "pointer" }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {loading ? (
        <div style={{ padding: 40, textAlign: "center", color: "#5F5F5F" }}>Loading hero backgrounds…</div>
      ) : (
        <div className="hero-variant-grid">
          {HERO_BACKGROUND_VARIANTS.map((variant) => {
            const image = draftBackgrounds[variant.key];
            const useCover = variant.key === "desktop" || variant.key === "tabletLandscape";

            return (
              <section key={variant.key} className="hero-variant-card">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
                  <div>
                    <h2 style={{ margin: "0 0 4px", color: NAVY, fontSize: 16, fontWeight: 700 }}>{variant.label}</h2>
                    <p style={{ margin: 0, color: "#718096", fontSize: 12 }}>{variant.description}</p>
                  </div>
                  <ImageIcon size={18} color={GOLD} />
                </div>

                <div className="hero-preview">
                  <Image
                    src={image.url}
                    alt={`${variant.label} hero preview`}
                    fill
                    unoptimized
                    sizes="(max-width: 760px) 100vw, 50vw"
                    onError={() => setStatus({
                      type: "error",
                      message: `${variant.label} preview could not load from storage. Re-upload the image and try again.`,
                    })}
                    style={{
                      objectFit: useCover ? "cover" : "contain",
                      objectPosition: variant.key === "desktop" ? "right center" : variant.key === "tabletLandscape" ? "80% center" : "center bottom",
                    }}
                  />
                </div>

                <div style={{ display: "grid", gap: 6, marginBottom: 16, fontSize: 12 }}>
                  <div style={{ color: NAVY }}>
                    <strong>Current image:</strong> {image.width.toLocaleString()} x {image.height.toLocaleString()} px
                  </div>
                  <div style={{ color: "#718096" }}>
                    <strong>Recommended:</strong> {variant.recommended}
                  </div>
                </div>

                <label className="hero-upload-label">
                  <Upload size={15} />
                  {uploadingVariant === variant.key ? "Uploading…" : "Upload / Replace Image"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label={`Upload ${variant.label} hero image`}
                    disabled={uploadingVariant !== null || saving}
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = "";
                      if (file) void handleUpload(variant.key, file);
                    }}
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" }}
                  />
                </label>
                <p style={{ margin: "8px 0 0", color: "#718096", fontSize: 11 }}>JPG, PNG, or WebP. Maximum file size: 10 MB.</p>
              </section>
            );
          })}
        </div>
      )}

      {hasChanges && (
        <div className="hero-save-bar">
          <div style={{ fontSize: 14, fontWeight: 700 }}>Unsaved hero background changes</div>
          <div style={{ display: "flex", gap: 10, flexShrink: 0 }}>
            <button
              type="button"
              onClick={discardChanges}
              disabled={saving || uploadingVariant !== null}
              style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 14px", border: "1px solid rgba(255,255,255,0.35)", borderRadius: 8, background: "transparent", color: "#FFF", fontWeight: 600, cursor: "pointer" }}
            >
              <RotateCcw size={14} /> Discard
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || uploadingVariant !== null}
              style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "10px 16px", border: 0, borderRadius: 8, background: GOLD, color: "#FFF", fontWeight: 700, cursor: "pointer", opacity: saving ? 0.7 : 1 }}
            >
              <Save size={14} /> {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
