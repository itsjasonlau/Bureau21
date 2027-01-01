import { CROPS } from "@/lib/hydroponics/config";

interface CropPictureProps { cropId: string; pictures: Readonly<Record<string, string>>; size?: number; isShadow?: boolean }

/** The crop's own 3D model as a picture, or its simple icon where the garden cannot be drawn. */
export function CropPicture({ cropId, pictures, size = 56, isShadow = false }: CropPictureProps) {
  const source = pictures[cropId];
  const icon = CROPS.find((c) => c.id === cropId)?.icon;
  if (!source) return <span aria-hidden="true" style={{ fontSize: size * 0.55, width: size, height: size }} className="grid place-items-center">{icon}</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a data URL made in the browser
    <img src={source} alt="" width={size} height={size} draggable={false} style={isShadow ? { filter: "brightness(0) opacity(0.28)" } : undefined} />
  );
}
