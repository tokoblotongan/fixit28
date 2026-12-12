import { ServiceCategory } from '../types/fixitTypes';

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    id: 'roof-leak',
    title: 'Atap & Genteng Bocor',
    unitLabel: 'titik',
    basePrice: 100000,
    materialPackageTitle: 'Paket Material TB Blotongan — Anti Bocor',
    materialPackagePrice: 75000,
    materialItems: ['Cat Waterproofing 1kg', 'Serat Fiber', 'Kuas'],
  },
  {
    id: 'sink-repair',
    title: 'Pasang & Perbaiki Wastafel',
    unitLabel: 'unit',
    basePrice: 150000,
    materialPackageTitle: 'Paket Material TB Blotongan — Instalasi Wastafel',
    materialPackagePrice: 85000,
    materialItems: ['Sifon', 'Selang Fleksibel', 'Seal Tape', 'Fischer'],
  },
  {
    id: 'tile-work',
    title: 'Pasang & Perbaiki Keramik',
    unitLabel: 'm²',
    basePrice: 65000,
    materialPackageTitle: 'Paket Material TB Blotongan — Perekat & Nat Keramik',
    materialPackagePrice: 55000,
    materialItems: ['Semen Mortar Perekat', 'Nat Keramik'],
  },
];
