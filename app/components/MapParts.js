"use client";

import { Polyline, TileLayer } from "react-leaflet";
import {
  ROUTE_CASING_STYLE,
  ROUTE_STYLE,
  TILE_ATTRIBUTION,
  TILE_URL,
} from "./mapIcons";

export function BaseTiles() {
  return (
    <TileLayer attribution={TILE_ATTRIBUTION} url={TILE_URL} maxZoom={19} />
  );
}

// خط المسار بحدّ أبيض تحته ليبقى واضحاً فوق الطرق الملوّنة.
export function RoutePath({ positions }) {
  if (!positions || positions.length === 0) {
    return null;
  }

  return (
    <>
      <Polyline
        positions={positions}
        pathOptions={ROUTE_CASING_STYLE}
        interactive={false}
      />
      <Polyline
        positions={positions}
        pathOptions={ROUTE_STYLE}
        interactive={false}
      />
    </>
  );
}
