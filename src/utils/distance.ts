import { MAX_RADIUS_KM } from '../config/fixitConfig';
import {
  Coordinates,
  StorePartner,
  TukangPartner,
} from '../types/fixitTypes';

export interface SimulationLocation {
  id: string;
  name: string;
  coords: Coordinates;
}

export interface TukangWithDistance extends TukangPartner {
  distanceToCustomerKm: number;
}

const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export const calculateDistanceKm = (
  from: Coordinates,
  to: Coordinates
): number => {
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);

  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const rawDistance = EARTH_RADIUS_KM * c;

  return Math.round(rawDistance * 10) / 10;
};

export const isWithinRadius = (
  distanceKm: number,
  maxRadiusKm: number = MAX_RADIUS_KM
): boolean => {
  return distanceKm <= maxRadiusKm;
};

export const filterAvailableTukang = (
  tukangList: TukangPartner[],
  store: StorePartner,
  customerCoords: Coordinates,
  specialtyId: string
): TukangWithDistance[] => {
  return tukangList
    .filter(
      (tukang) =>
        tukang.storeId === store.id &&
        tukang.isOnline &&
        tukang.verified &&
        tukang.specialtyIds.includes(specialtyId)
    )
    .map((tukang) => ({
      ...tukang,
      distanceToCustomerKm: calculateDistanceKm(
        { lat: tukang.lat, lng: tukang.lng },
        customerCoords
      ),
    }))
    .filter((tukang) =>
      isWithinRadius(tukang.distanceToCustomerKm, store.radiusKm)
    )
    .sort((a, b) => a.distanceToCustomerKm - b.distanceToCustomerKm);
};

export const SIMULATION_LOCATIONS: SimulationLocation[] = [
  {
    id: 'loc-blotongan',
    name: 'Blotongan, Sidorejo (Dekat TB Blotongan)',
    coords: { lat: -7.3125, lng: 110.4941 },
  },
  {
    id: 'loc-sidorejo',
    name: 'Sidorejo Lor, Salatiga',
    coords: { lat: -7.3218, lng: 110.4965 },
  },
  {
    id: 'loc-sidomukti',
    name: 'Sidomukti (Sekitar Tamansari / Kalicacing)',
    coords: { lat: -7.3312, lng: 110.5014 },
  },
  {
    id: 'loc-tingkir',
    name: 'Tingkir Lor, Salatiga',
    coords: { lat: -7.3536, lng: 110.5142 },
  },
  {
    id: 'loc-argomulyo',
    name: 'Ledok / Cebongan, Argomulyo',
    coords: { lat: -7.3585, lng: 110.4928 },
  },
  {
    id: 'loc-tuntang',
    name: 'Tuntang, Kab. Semarang (~7,5 km)',
    coords: { lat: -7.2564, lng: 110.4538 },
  },
  {
    id: 'loc-bawen',
    name: 'Bawen, Kab. Semarang (> 10 km — Luar Radius)',
    coords: { lat: -7.2435, lng: 110.4272 },
  },
];
