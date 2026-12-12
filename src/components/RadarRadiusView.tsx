import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import React, { useEffect, useMemo, useRef } from 'react';
import { MAX_RADIUS_KM, TB_BLOTONGAN } from '../config/fixitConfig';
import {
  Coordinates,
  StorePartner,
  TukangPartner,
} from '../types/fixitTypes';
import {
  calculateDistanceKm,
  isWithinRadius,
  TukangWithDistance,
} from '../utils/distance';
import { formatIDR } from '../utils/whatsappFormatter';

export interface RadarRadiusViewProps {
  customerCoords?: Coordinates;
  customerLabel?: string;
  store?: StorePartner;
  tukangList: Array<TukangPartner | TukangWithDistance>;
  selectedTukangId?: string;
  maxRadiusKm?: number;
  baseServicePrice?: number;
  onSelectTukang?: (tukangId: string) => void;
}

const DEFAULT_SALATIGA_COORDS: Coordinates = {
  lat: TB_BLOTONGAN.lat, // -7.3114
  lng: TB_BLOTONGAN.lng, // 110.4932
};

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

const escapeHtml = (unsafe: string): string =>
  unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

export const RadarRadiusView: React.FC<RadarRadiusViewProps> = ({
  customerCoords = DEFAULT_SALATIGA_COORDS,
  customerLabel = 'Titik Lokasi Anda',
  store = TB_BLOTONGAN,
  tukangList,
  selectedTukangId,
  maxRadiusKm = MAX_RADIUS_KM,
  baseServicePrice,
  onSelectTukang,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const dynamicLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const effectiveRadiusKm = maxRadiusKm || store.radiusKm || MAX_RADIUS_KM;

  const storeDistanceKm = useMemo(
    () =>
      calculateDistanceKm(customerCoords, {
        lat: store.lat,
        lng: store.lng,
      }),
    [customerCoords, store.lat, store.lng]
  );

  const isStoreWithinCoverage = useMemo(
    () => isWithinRadius(storeDistanceKm, effectiveRadiusKm),
    [storeDistanceKm, effectiveRadiusKm]
  );

  const enrichedTukangList = useMemo(() => {
    return tukangList
      .map((tukang, idx) => {
        const distanceKm =
          'distanceToCustomerKm' in tukang
            ? tukang.distanceToCustomerKm
            : calculateDistanceKm(customerCoords, {
                lat: tukang.lat,
                lng: tukang.lng,
              });

        return {
          ...tukang,
          distanceKm,
          isWithin: isWithinRadius(distanceKm, effectiveRadiusKm),
          isNearest: idx === 0,
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [tukangList, customerCoords, effectiveRadiusKm]);

  // 1. Inisialisasi Leaflet Map sekali saat mount & bersihkan bersih saat unmount
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [customerCoords.lat, customerCoords.lng],
      zoom: 11,
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
      className: 'fixit28-osm-dark-tiles',
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    dynamicLayerGroupRef.current = layerGroup;

    // Trigger invalidateSize bertahap agar peta langsung ter-render 100% penuh tanpa potongan abu-abu
    map.invalidateSize();
    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize();
    });
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    const handleWindowResize = () => {
      map.invalidateSize();
    };
    window.addEventListener('resize', handleWindowResize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleWindowResize);
      layerGroup.clearLayers();
      map.remove();
      mapInstanceRef.current = null;
      dynamicLayerGroupRef.current = null;
    };
  }, []);

  // 2. Render ulang lingkaran batas 10 km, gelombang radar, dan pin marker saat data berubah
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = dynamicLayerGroupRef.current;
    if (!map || !layerGroup) return;

    map.invalidateSize();
    layerGroup.clearLayers();

    const customerLatLng: L.LatLngExpression = [
      customerCoords.lat,
      customerCoords.lng,
    ];

    // Lingkaran batas radius maksimal (default 10 km = 10.000 meter) berwarna Amber #F59E0B
    const radiusCircle = L.circle(customerLatLng, {
      radius: effectiveRadiusKm * 1000,
      color: isStoreWithinCoverage ? '#F59E0B' : '#EF4444',
      weight: 2,
      opacity: 0.9,
      dashArray: '6 5',
      fillColor: isStoreWithinCoverage ? '#F59E0B' : '#EF4444',
      fillOpacity: 0.1,
    }).addTo(layerGroup);

    // Lingkaran bantu setengah radius (5 km) untuk referensi skala visual
    L.circle(customerLatLng, {
      radius: (effectiveRadiusKm * 1000) / 2,
      color: '#94A3B8',
      weight: 1,
      opacity: 0.35,
      dashArray: '3 4',
      fill: false,
    }).addTo(layerGroup);

    // Marker Titik Pusat Pelanggan dengan efek radar gelombang halus (CSS pulse)
    const customerIcon = L.divIcon({
      className: 'fixit28-customer-radar-icon',
      iconSize: [64, 64],
      iconAnchor: [32, 32],
      popupAnchor: [0, -14],
      html: `
        <div class="relative flex h-16 w-16 items-center justify-center">
          <span class="fixit28-radar-wave absolute h-14 w-14 rounded-full border border-amber-400/80 bg-amber-500/20"></span>
          <span class="fixit28-radar-wave-delayed absolute h-14 w-14 rounded-full border border-amber-400/50 bg-amber-500/10"></span>
          <span class="relative z-10 flex h-4 w-4 items-center justify-center rounded-full border-2 border-slate-950 bg-amber-400 shadow-lg shadow-amber-500/50"></span>
        </div>
      `,
    });

    L.marker(customerLatLng, {
      icon: customerIcon,
      zIndexOffset: 1000,
    })
      .bindPopup(
        `<div style="font-family:system-ui,sans-serif;color:#0F172A;min-width:150px;">
          <strong style="display:block;font-size:12px;">📍 ${escapeHtml(
            customerLabel
          )}</strong>
          <span style="font-size:11px;color:#475569;">Pusat Radar Radius ${effectiveRadiusKm} km</span>
        </div>`
      )
      .addTo(layerGroup);

    // Marker Hub Material TB Blotongan (store)
    const storeIcon = L.divIcon({
      className: 'fixit28-store-marker-icon',
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      popupAnchor: [0, -16],
      html: `
        <div style="
          width:34px;
          height:34px;
          border-radius:10px;
          background:${isStoreWithinCoverage ? '#F59E0B' : '#EF4444'};
          border:2px solid #0B1120;
          color:${isStoreWithinCoverage ? '#090D16' : '#FFFFFF'};
          font-weight:900;
          font-size:11px;
          display:flex;
          align-items:center;
          justify-content:center;
          box-shadow:0 4px 12px rgba(0,0,0,0.65);
        ">
          TB
        </div>
      `,
    });

    L.marker([store.lat, store.lng], {
      icon: storeIcon,
      zIndexOffset: 900,
    })
      .bindTooltip(
        `${store.name.split(',')[0]} (${storeDistanceKm.toFixed(1)} km)`,
        {
          permanent: true,
          direction: 'bottom',
          offset: [0, 12],
          className: 'fixit28-dark-tooltip',
        }
      )
      .bindPopup(
        `<div style="font-family:system-ui,sans-serif;color:#0F172A;min-width:170px;">
          <strong style="display:block;font-size:12px;">🏪 ${escapeHtml(
            store.name
          )}</strong>
          <span style="display:block;font-size:11px;color:#334155;margin-top:2px;">${escapeHtml(
            store.address
          )}</span>
          <span style="display:inline-block;margin-top:4px;font-size:11px;font-weight:700;color:#B45309;">
            Jarak ke lokasi: ${storeDistanceKm.toFixed(1)} km
          </span>
        </div>`
      )
      .addTo(layerGroup);

    // Marker Mitra Tukang terdekat sesuai koordinatnya masing-masing
    enrichedTukangList.forEach((tukang) => {
      const isSelected = selectedTukangId === tukang.id;
      const dotColor = isSelected
        ? '#F59E0B'
        : tukang.isOnline
        ? '#10B981'
        : '#64748B';

      const tukangIcon = L.divIcon({
        className: 'fixit28-tukang-marker-icon',
        iconSize: [26, 26],
        iconAnchor: [13, 13],
        popupAnchor: [0, -12],
        html: `
          <div style="
            width:26px;
            height:26px;
            border-radius:9999px;
            background:${dotColor};
            border:2.5px solid #0B1120;
            box-shadow:0 0 0 ${
              isSelected ? '4px rgba(245,158,11,0.35)' : '0px transparent'
            }, 0 3px 8px rgba(0,0,0,0.65);
            display:flex;
            align-items:center;
            justify-content:center;
            font-size:11px;
            font-weight:800;
            color:#090D16;
            cursor:pointer;
          ">
            🔧
          </div>
        `,
      });

      const marker = L.marker([tukang.lat, tukang.lng], {
        icon: tukangIcon,
        zIndexOffset: isSelected ? 950 : 800,
      })
        .bindTooltip(
          `${tukang.name.split(' ').slice(0, 2).join(' ')} • ${tukang.distanceKm.toFixed(
            1
          )} km`,
          {
            direction: 'top',
            offset: [0, -10],
            className: 'fixit28-dark-tooltip',
          }
        )
        .bindPopup(
          `<div style="font-family:system-ui,sans-serif;color:#0F172A;min-width:165px;">
            <strong style="display:block;font-size:12px;">${escapeHtml(
              tukang.name
            )}</strong>
            <span style="display:block;font-size:11px;color:#334155;">
              ★ ${tukang.rating.toFixed(1)} • ${tukang.completedJobs} pekerjaan
            </span>
            <span style="display:inline-block;margin-top:4px;font-size:11px;font-weight:700;color:#047857;">
              Jarak: ${tukang.distanceKm.toFixed(1)} km (${
            tukang.isOnline ? 'Online' : 'Offline'
          })
            </span>
          </div>`
        )
        .addTo(layerGroup);

      if (onSelectTukang) {
        marker.on('click', () => {
          onSelectTukang(tukang.id);
        });
      }
    });

    // Sesuaikan viewport agar lingkaran batas 10 km terlihat utuh dengan padding rapi
    const bounds = radiusCircle.getBounds();
    map.fitBounds(bounds, {
      padding: [24, 24],
      maxZoom: 12,
      animate: true,
    });
  }, [
    customerCoords,
    customerLabel,
    store,
    storeDistanceKm,
    isStoreWithinCoverage,
    effectiveRadiusKm,
    enrichedTukangList,
    selectedTukangId,
    onSelectTukang,
  ]);

  return (
    <section
      aria-label={`Peta Radar Jangkauan ${effectiveRadiusKm} km`}
      className="overflow-hidden rounded-2xl border border-white/10 bg-[#131C31] shadow-xl shadow-black/30"
    >
      {/* CSS Filter Dark Mode untuk OpenStreetMap + Gelombang Radar Ringan */}
      <style>{`
        @keyframes fixit28PulseRing {
          0% {
            transform: scale(0.28);
            opacity: 0.9;
          }
          100% {
            transform: scale(1.65);
            opacity: 0;
          }
        }
        .fixit28-radar-wave {
          animation: fixit28PulseRing 2.6s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
        .fixit28-radar-wave-delayed {
          animation: fixit28PulseRing 2.6s cubic-bezier(0.16, 1, 0.3, 1) 1.3s infinite;
        }
        .fixit28-dark-map [class*="leaflet-tile-container"] img,
        .fixit28-dark-map .fixit28-osm-dark-tiles {
          filter: brightness(0.32) invert(1) hue-rotate(185deg) saturate(0.9) contrast(1.25);
        }
        .fixit28-dark-tooltip.leaflet-tooltip {
          background-color: rgba(11, 17, 32, 0.94);
          border: 1px solid rgba(255, 255, 255, 0.16);
          color: #F1F5F9;
          font-size: 10px;
          font-weight: 700;
          padding: 2px 6px;
          border-radius: 6px;
          box-shadow: 0 4px 10px rgba(0, 0, 0, 0.5);
        }
        .fixit28-dark-tooltip.leaflet-tooltip-bottom::before {
          border-bottom-color: rgba(11, 17, 32, 0.94);
        }
        .fixit28-dark-tooltip.leaflet-tooltip-top::before {
          border-top-color: rgba(11, 17, 32, 0.94);
        }
        .fixit28-dark-map.leaflet-container {
          background: #0B1120 !important;
          font-family: inherit;
        }
        .fixit28-dark-map .leaflet-control-attribution {
          background: rgba(11, 17, 32, 0.78) !important;
          color: #94A3B8 !important;
          font-size: 9px !important;
        }
        .fixit28-dark-map .leaflet-control-attribution a {
          color: #FBBF24 !important;
        }
      `}</style>

      {/* Header Radar */}
      <div className="flex flex-col justify-between gap-2 border-b border-white/10 bg-[#0B1120]/85 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
            </span>
            <h3 className="text-sm font-extrabold tracking-tight text-slate-100">
              Peta Radar Jangkauan Layanan ({effectiveRadiusKm} km)
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Pusat: <span className="text-slate-200">{customerLabel}</span> •
            Hub: <span className="text-amber-300">{store.name}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          <span
            className={`rounded-full border px-2.5 py-1 ${
              isStoreWithinCoverage
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-red-500/30 bg-red-500/10 text-red-300'
            }`}
          >
            Jarak Toko: {storeDistanceKm.toFixed(1)} km
          </span>
          {typeof baseServicePrice === 'number' && baseServicePrice > 0 && (
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-300">
              Mulai {formatIDR(baseServicePrice)}
            </span>
          )}
        </div>
      </div>

      {/* Layout Peta Gelap + Daftar Mitra Terdeteksi */}
      <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 lg:grid-cols-12 lg:items-stretch">
        {/* Kanvas Peta OpenStreetMap Dark Filter */}
        <div className="flex flex-col lg:col-span-7">
          <div className="relative h-[300px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0B1120] shadow-inner sm:h-[340px]">
            <div
              ref={mapContainerRef}
              className="fixit28-dark-map z-0 h-full w-full"
              aria-label="Peta interaktif radius 10 km"
            />
          </div>

          {/* Legenda Peta */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-amber-400/30" />
              Lokasi Pelanggan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-amber-500 text-[8px] font-black text-slate-950">
                TB
              </span>
              Hub Material
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              Tukang Online
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm border border-dashed border-amber-400 bg-amber-500/15" />
              Batas {effectiveRadiusKm} km
            </span>
          </div>
        </div>

        {/* Daftar Mitra Tukang di Sekitar Radar */}
        <div className="flex flex-col justify-between space-y-2.5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Mitra Terdeteksi ({enrichedTukangList.length})
            </span>
            <span className="text-[11px] text-slate-400">
              Urut Jarak Terdekat
            </span>
          </div>

          {enrichedTukangList.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-white/10 bg-[#0B1120] p-4 text-center text-xs text-slate-400">
              Tidak ada mitra tukang online yang terdeteksi dalam radius{' '}
              {effectiveRadiusKm} km untuk layanan ini.
            </div>
          ) : (
            <div className="max-h-[300px] flex-1 space-y-2 overflow-y-auto pr-1">
              {enrichedTukangList.map((tukang) => {
                const isSelected = selectedTukangId === tukang.id;
                return (
                  <button
                    key={tukang.id}
                    type="button"
                    onClick={() => onSelectTukang?.(tukang.id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40'
                        : 'border-white/10 bg-[#0B1120]/90 hover:border-white/20 hover:bg-[#1E293B]/70'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            tukang.isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                        <p className="truncate text-xs font-bold text-slate-100">
                          {tukang.name}
                        </p>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        <span className="text-amber-400">★</span>{' '}
                        {tukang.rating.toFixed(1)} • {tukang.completedJobs} job
                        •{' '}
                        <span
                          className={
                            tukang.isOnline
                              ? 'font-semibold text-emerald-400'
                              : 'text-slate-500'
                          }
                        >
                          {tukang.isOnline ? 'Online' : 'Offline'}
                        </span>
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="inline-block rounded-md border border-amber-500/30 bg-[#131C31] px-2 py-0.5 font-mono text-xs font-extrabold text-amber-400">
                        {tukang.distanceKm.toFixed(1)} km
                      </span>
                      {tukang.isNearest && (
                        <p className="mt-0.5 text-[10px] font-bold text-emerald-400">
                          Terdekat
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
