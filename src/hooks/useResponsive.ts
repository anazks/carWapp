import { useMemo } from "react";
import { useWindowDimensions } from "react-native";

// Sizes scale with screen width (designed at 390pt), within limits so text
// never gets tiny on small phones or huge on tablets.
export function useResponsive() {
  const { width, height, fontScale } = useWindowDimensions();
  return useMemo(() => {
    const scale = Math.min(Math.max(width / 390, 0.86), 1.2);
    const isTablet = width >= 700;
    const isCompact = width < 360;
    // Content stays a readable width on tablets / landscape.
    const contentWidth = Math.min(width, isTablet ? 760 : width);
    const gutter = Math.round(Math.min(Math.max(width * 0.05, 14), 28));
    // Font sizes: scale with width but respect the user's text-size setting.
    const fs = (size: number) => Math.round(size * scale * Math.min(fontScale, 1.3) / fontScale * 10) / 10;
    const sz = (size: number) => Math.round(size * scale);
    return { width, height, scale, isTablet, isCompact, contentWidth, gutter, fs, sz, columns: isTablet ? 2 : 1 };
  }, [width, height, fontScale]);
}
