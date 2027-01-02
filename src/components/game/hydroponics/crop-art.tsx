"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Pictures = Readonly<Record<string, string>>;

/** null while drawing. Empty when this browser cannot draw them, and then no space is kept. */
const CropPictures = createContext<Pictures | null>({});

let drawn: Promise<Pictures> | null = null;

/** The ripe plants of the 3D garden, drawn once as small pictures. */
async function drawPictures(): Promise<Pictures> {
  const [{ WebGLRenderer }, { cropPictures }] = await Promise.all([import("three"), import("@/components/game/garden/world/thumbs")]);
  const renderer = new WebGLRenderer({ alpha: true, antialias: false });
  try {
    return cropPictures(renderer);
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

export function CropArtProvider({ children }: { children: ReactNode }) {
  const [pictures, setPictures] = useState<Pictures | null>(null);
  useEffect(() => {
    let isGone = false;
    drawn ??= drawPictures().catch((error: unknown) => {
      console.warn("[farm] plant pictures could not be drawn, showing names only", error);
      return {};
    });
    void drawn.then((made) => { if (!isGone) setPictures(made); });
    return () => { isGone = true; };
  }, []);
  return <CropPictures.Provider value={pictures}>{children}</CropPictures.Provider>;
}

/** Always beside the plant's name, so it needs no text of its own. */
export function CropArt({ cropId, size }: { cropId: string; size: number }) {
  const pictures = useContext(CropPictures);
  const source = pictures?.[cropId];
  if (pictures && !source) return null;
  return (
    <span aria-hidden="true" className="block shrink-0" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made in the browser */}
      {source ? <img src={source} alt="" width={size} height={size} draggable={false} /> : null}
    </span>
  );
}
