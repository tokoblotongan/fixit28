export type StorePartnershipType = 'owner' | 'subscriber';

export type SubscriptionPlan = 'starter' | 'pro' | 'enterprise';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface StorePartner extends Coordinates {
  id: string;
  name: string;
  address: string;
  whatsappNumber: string;
  partnershipType: StorePartnershipType;
  subscriptionPlan: SubscriptionPlan;
  radiusKm: number;
  isActive: boolean;
}

export interface ServiceCategory {
  id: string;
  title: string;
  unitLabel: string;
  basePrice: number;
  materialPackageTitle: string;
  materialPackagePrice: number;
  materialItems: string[];
}

export interface TukangPartner extends Coordinates {
  id: string;
  name: string;
  specialtyIds: string[];
  rating: number;
  completedJobs: number;
  isOnline: boolean;
  verified: boolean;
  storeId: string;
}

export type OrderScheduleType = 'urgent' | 'scheduled';

export type OrderStatus =
  | 'searching'
  | 'accepted'
  | 'on_the_way'
  | 'working'
  | 'completed';

export interface FixitOrder {
  id: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerCoords: Coordinates;
  distanceFromStoreKm: number;
  storeId: string;
  serviceId: string;
  quantity: number;
  includeMaterialPackage: boolean;
  scheduleType: OrderScheduleType;
  scheduledDate?: string;
  scheduledTimeSlot?: string;
  notes?: string;
  tukangId?: string;
  status: OrderStatus;
  serviceSubtotal: number;
  materialSubtotal: number;
  urgentFee: number;
  platformFee: number;
  totalPrice: number;
  createdAt: string;
}
