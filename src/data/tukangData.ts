import { TB_BLOTONGAN } from '../config/fixitConfig';
import { TukangPartner } from '../types/fixitTypes';

export const INITIAL_TUKANG: TukangPartner[] = [
  {
    id: 'tkg-001',
    name: 'Pak Slamet Riyadi',
    specialtyIds: ['roof-leak', 'tile-work'],
    // ~1.1 km selatan TB Blotongan (sekitar Kauman Kidul / Sidorejo)
    lat: -7.3212,
    lng: 110.4945,
    rating: 4.9,
    completedJobs: 142,
    isOnline: true,
    verified: true,
    storeId: TB_BLOTONGAN.id,
  },
  {
    id: 'tkg-002',
    name: 'Mas Agus Santoso',
    specialtyIds: ['sink-repair'],
    // ~2.3 km tenggara TB Blotongan (sekitar pusat kota / Kalicacing)
    lat: -7.3315,
    lng: 110.4988,
    rating: 4.8,
    completedJobs: 98,
    isOnline: true,
    verified: true,
    storeId: TB_BLOTONGAN.id,
  },
  {
    id: 'tkg-003',
    name: 'Pak Bambang Sutrisno',
    specialtyIds: ['tile-work', 'roof-leak'],
    // ~3.8 km barat daya TB Blotongan (sekitar Pulutan / Sidorejo)
    lat: -7.3268,
    lng: 110.4618,
    rating: 4.9,
    completedJobs: 215,
    isOnline: true,
    verified: true,
    storeId: TB_BLOTONGAN.id,
  },
  {
    id: 'tkg-004',
    name: 'Mas Hendra Wijaya',
    specialtyIds: ['sink-repair', 'tile-work'],
    // ~5.6 km selatan TB Blotongan (sekitar Tingkir / Cebongan)
    lat: -7.3612,
    lng: 110.5015,
    rating: 4.7,
    completedJobs: 64,
    isOnline: true,
    verified: true,
    storeId: TB_BLOTONGAN.id,
  },
  {
    id: 'tkg-005',
    name: 'Pak Darmawan',
    specialtyIds: ['roof-leak', 'sink-repair', 'tile-work'],
    // ~8.4 km utara TB Blotongan (sekitar Tuntang / batas luar utara)
    lat: -7.2365,
    lng: 110.4832,
    rating: 4.8,
    completedJobs: 179,
    isOnline: false,
    verified: true,
    storeId: TB_BLOTONGAN.id,
  },
  {
    id: 'tkg-006',
    name: 'Pak Joko Purnomo',
    specialtyIds: ['roof-leak', 'tile-work'],
    // ~12.8 km selatan TB Blotongan (sekitar Tengaran — di luar radius 10 km untuk uji filter radius)
    lat: -7.4258,
    lng: 110.5112,
    rating: 4.6,
    completedJobs: 53,
    isOnline: true,
    verified: true,
    storeId: TB_BLOTONGAN.id,
  },
];
