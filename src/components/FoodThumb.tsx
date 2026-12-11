"use client";

/**
 * Square food picture. Items without a photo get a calm tinted tile with the
 * dish's first character, so the menu still scans as food rather than text.
 */
export function FoodThumb({
  name,
  imageUrl,
  dept,
  size = 84,
  soldOut = false,
}: {
  name: string;
  imageUrl: string | null | undefined;
  dept: string;
  size?: number;
  soldOut?: boolean;
}) {
  const tint = dept === "lunch" ? "var(--tint-lunch)" : "var(--tint)";
  const radius = Math.round(size * 0.24);
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        loading="lazy"
        decoding="async"
        width={size}
        height={size}
        className={`object-cover shrink-0 bg-[var(--fill-3)] ${soldOut ? "grayscale opacity-60" : ""}`}
        style={{ width: size, height: size, borderRadius: radius }}
      />
    );
  }
  const ch = Array.from(name.trim())[0] || "餐";
  return (
    <span
      aria-hidden="true"
      className={`shrink-0 grid place-items-center font-bold select-none ${soldOut ? "opacity-50" : ""}`}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        fontSize: Math.round(size * 0.4),
        fontFamily: "var(--font-rounded)",
        color: soldOut ? "var(--label-3)" : tint,
        background: soldOut ? "var(--fill-3)" : `color-mix(in srgb, ${tint} 13%, transparent)`,
      }}
    >
      {ch}
    </span>
  );
}
