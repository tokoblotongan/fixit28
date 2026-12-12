import { StorePartner } from '../types/fixitTypes';

export const MAX_RADIUS_KM = 10;
export const PLATFORM_FEE = 10000;
export const URGENT_FEE = 20000;
export const CANCEL_VISIT_FEE = 25000;
export const DEFAULT_WHATSAPP_NUMBER = '6287730541898';

export const TB_BLOTONGAN: StorePartner = {
  id: 'tb-blotongan',
  name: 'TB Blotongan, Salatiga',
  address: 'TB Blotongan, Blotongan, Sidorejo, Salatiga',
  lat: -7.3114,
  lng: 110.4932,
  whatsappNumber: DEFAULT_WHATSAPP_NUMBER,
  partnershipType: 'owner',
  subscriptionPlan: 'pro',
  radiusKm: MAX_RADIUS_KM,
  isActive: true,
};

export const STORE_PARTNERS: StorePartner[] = [TB_BLOTONGAN];

export const DEFAULT_ACTIVE_STORE_ID = TB_BLOTONGAN.id;
