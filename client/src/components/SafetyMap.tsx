import { useEffect, useRef } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { SafetyArea, SafetyCategory, TransportType } from '../types/safety';
import type { IntelligenceCluster, ProvenanceEntry } from '../types/intelligence';
import {
  ADDIS_CENTER,
  ADDIS_ZOOM,
  categoryColor,
  categoryLabel,
  transportLabel,
} from '../lib/safety';

interface SafetyMapProps {
  areas: SafetyArea[];
  categories: SafetyCategory[];
  transportTypes: TransportType[];
  draftLocation: { lat: number; lng: number } | null;
  picking: boolean;
  onPick: (lat: number, lng: number) => void;
  clusters?: IntelligenceCluster[];
  provenance?: ProvenanceEntry[];
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

export default function SafetyMap({
  areas,
  categories,
  transportTypes,
  draftLocation,
  picking,
  onPick,
  clusters = [],
  provenance = [],
}: SafetyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const areaLayerRef = useRef<L.LayerGroup | null>(null);
  const clusterLayerRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);
  const pickingRef = useRef(picking);
  const onPickRef = useRef(onPick);

  useEffect(() => {
    pickingRef.current = picking;
  }, [picking]);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const map = L.map(container, {
      center: ADDIS_CENTER,
      zoom: ADDIS_ZOOM,
      minZoom: 10,
      maxZoom: 18,
      scrollWheelZoom: false,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    areaLayerRef.current = L.layerGroup().addTo(map);
    clusterLayerRef.current = L.layerGroup().addTo(map);
    draftLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (event: L.LeafletMouseEvent) => {
      if (!pickingRef.current) return;
      onPickRef.current(event.latlng.lat, event.latlng.lng);
    });

    mapRef.current = map;
    const frame = requestAnimationFrame(() => map.invalidateSize());

    return () => {
      cancelAnimationFrame(frame);
      map.remove();
      mapRef.current = null;
      areaLayerRef.current = null;
      clusterLayerRef.current = null;
      draftLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = areaLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    areas.forEach((area) => {
      const colors = categoryColor(area.category);
      const circle = L.circle([area.lat, area.lng], {
        radius: area.radiusMeters,
        color: colors.stroke,
        weight: 1.5,
        opacity: 0.85,
        fillColor: colors.fill,
        fillOpacity: Math.min(0.14 + area.reportCount * 0.02, 0.3),
        dashArray: area.isDemo ? '5 4' : undefined,
      });

      const demoNote = area.isDemo ? '<br/><em>Demonstration data</em>' : '';
      circle.bindTooltip(
        `<strong>${escapeHtml(categoryLabel(categories, area.category))}</strong><br/>` +
          `${escapeHtml(transportLabel(transportTypes, area.transportType))}<br/>` +
          `${area.reportCount} community reports<br/>` +
          `Approx. ${Math.round(area.radiusMeters)} m area${demoNote}`,
        { direction: 'top', opacity: 0.96 }
      );

      circle.addTo(layer);
    });
  }, [areas, categories, transportTypes]);

  useEffect(() => {
    const layer = clusterLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    clusters.forEach((cluster) => {
      const colors = categoryColor(cluster.category);
      const isDemo = cluster.provenance === 'synthetic_demo';
      const label =
        provenance.find((entry) => entry.id === cluster.provenance)?.label ?? cluster.provenance;

      const circle = L.circle([cluster.lat, cluster.lng], {
        radius: 340,
        color: colors.stroke,
        weight: cluster.provenance === 'moderator_approved' ? 2.5 : 1.5,
        opacity: 0.9,
        fillColor: colors.fill,
        // Aggregated patterns use a striped pattern so they are visually distinct
        // from the single-concern areas already on the map.
        fillOpacity: 0.22,
        dashArray: isDemo ? '3 5' : undefined,
      });

      circle.bindTooltip(
        `<strong>${escapeHtml(cluster.categoryLabel)}</strong><br/>` +
          `${escapeHtml(cluster.placeKindLabel)} · ${escapeHtml(cluster.transportLabel)}<br/>` +
          `${cluster.reportCount} aggregated reports<br/>` +
          `${escapeHtml(label)}`,
        { direction: 'top', opacity: 0.96 }
      );

      circle.addTo(layer);
    });
  }, [clusters, provenance]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = draftLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (!draftLocation) return;

    const point: L.LatLngTuple = [draftLocation.lat, draftLocation.lng];

    L.circle(point, {
      radius: 340,
      color: '#0f766e',
      weight: 2,
      dashArray: '6 6',
      fillColor: '#0d9488',
      fillOpacity: 0.14,
    }).addTo(layer);

    L.circleMarker(point, {
      radius: 5,
      color: '#ffffff',
      weight: 2,
      fillColor: '#0f766e',
      fillOpacity: 1,
    })
      .addTo(layer)
      .bindTooltip('Approximate location for your report', { direction: 'top' });

    map.setView(point, Math.max(map.getZoom(), 14));
  }, [draftLocation]);

  return (
    <div className={`safety-map relative ${picking ? 'is-picking' : ''}`}>
      <div
        ref={containerRef}
        className="h-[400px] w-full overflow-hidden rounded-xl border border-slate-200/80 sm:h-[500px] lg:h-[540px]"
        role="region"
        aria-label="Map of aggregated, community-reported transport safety concerns in Addis Ababa"
      />

      {picking && (
        <div className="pointer-events-none absolute inset-x-3 top-3 z-[600] rounded-lg border border-teal-700/20 bg-white/95 px-3 py-2 text-xs font-medium text-teal-900 shadow-sm">
          Tap the map to set an approximate location for your report.
        </div>
      )}
    </div>
  );
}
