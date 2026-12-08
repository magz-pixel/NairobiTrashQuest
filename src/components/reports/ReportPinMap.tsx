import { useMemo } from 'react'
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { MAP_MAX_ZOOM, MAP_TILE_ATTRIBUTION, MAP_TILE_URL } from '../../lib/mapTiles'

const pinIcon = L.divIcon({
  className: '',
  html: '<div style="width:18px;height:18px;border-radius:999px;background:#063b32;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35)"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

export function ReportPinMap({
  lat,
  lng,
  onChange,
  readOnly = false,
  className = 'h-40',
  hideMarker = false,
  zoom = 16,
}: {
  lat: number
  lng: number
  onChange?: (lat: number, lng: number) => void
  /** Show-only map (shared hotspot pages): fixed pin. */
  readOnly?: boolean
  className?: string
  /** Location unknown: show the map without a pin until the person taps where the spot is. */
  hideMarker?: boolean
  zoom?: number
}) {
  const handlers = useMemo(
    () => ({
      dragend(event: L.LeafletEvent) {
        const point = event.target.getLatLng() as L.LatLng
        onChange?.(point.lat, point.lng)
      },
    }),
    [onChange],
  )

  return (
    <div className={`${className} overflow-hidden rounded-lg`}>
      <MapContainer
        center={[lat, lng]}
        zoom={zoom}
        maxZoom={MAP_MAX_ZOOM}
        className="h-full w-full"
        zoomControl={false}
        attributionControl
      >
        <TileLayer attribution={MAP_TILE_ATTRIBUTION} url={MAP_TILE_URL} maxZoom={MAP_MAX_ZOOM} />
        {hideMarker ? null : (
          <Marker position={[lat, lng]} icon={pinIcon} draggable={!readOnly} eventHandlers={readOnly ? undefined : handlers} />
        )}
        {readOnly ? null : <TapToPlace onTap={(la, ln) => onChange?.(la, ln)} />}
      </MapContainer>
    </div>
  )
}

/** Tapping the map moves the pin there (easier than dragging on a phone). */
function TapToPlace({ onTap }: { onTap: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onTap(e.latlng.lat, e.latlng.lng) })
  return null
}
