import React, { useEffect, useMemo, useState } from 'react';
import { AdminStorePanel } from './components/AdminStorePanel';
import {
  AppRoleMode,
  HeaderRoleSwitch,
} from './components/HeaderRoleSwitch';
import { Step1ServiceSelect } from './components/Step1ServiceSelect';
import { Step2LocationRadius } from './components/Step2LocationRadius';
import { Step3DamageForm } from './components/Step3DamageForm';
import { Step4SummarySafety } from './components/Step4SummarySafety';
import { Step5OrderTracking } from './components/Step5OrderTracking';
import {
  DEFAULT_ACTIVE_STORE_ID,
  PLATFORM_FEE,
  STORE_PARTNERS,
  TB_BLOTONGAN,
  URGENT_FEE,
} from './config/fixitConfig';
import { SERVICE_CATEGORIES } from './data/catalogData';
import { INITIAL_TUKANG } from './data/tukangData';
import {
  Coordinates,
  FixitOrder,
  OrderScheduleType,
  OrderStatus,
  StorePartner,
} from './types/fixitTypes';
import {
  calculateDistanceKm,
  filterAvailableTukang,
  SIMULATION_LOCATIONS,
} from './utils/distance';

const STORAGE_ORDERS_KEY = 'fixit28_orders_v1';

type CustomerWizardStep = 1 | 2 | 3 | 4 | 5;

const loadStoredOrders = (): FixitOrder[] => {
  try {
    const raw = localStorage.getItem(STORAGE_ORDERS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FixitOrder[]) : [];
  } catch {
    return [];
  }
};

export function App() {
  const [activeRole, setActiveRole] = useState<AppRoleMode>('customer');
  const [activeStoreId] = useState<string>(DEFAULT_ACTIVE_STORE_ID);
  const [orders, setOrders] = useState<FixitOrder[]>(loadStoredOrders);

  // State Wizard Pelanggan
  const [wizardStep, setWizardStep] = useState<CustomerWizardStep>(1);
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    SERVICE_CATEGORIES[0].id
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [includeMaterialPackage, setIncludeMaterialPackage] =
    useState<boolean>(true);

  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerAddress, setCustomerAddress] = useState<string>('');
  const [customerCoords, setCustomerCoords] = useState<Coordinates>(
    SIMULATION_LOCATIONS[0]?.coords ?? {
      lat: TB_BLOTONGAN.lat,
      lng: TB_BLOTONGAN.lng,
    }
  );
  const [selectedTukangId, setSelectedTukangId] = useState<string | undefined>(
    undefined
  );

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [notes, setNotes] = useState<string>('');
  const [scheduleType, setScheduleType] =
    useState<OrderScheduleType>('urgent');
  const [scheduledDate, setScheduledDate] = useState<string>('');
  const [scheduledTimeSlot, setScheduledTimeSlot] = useState<string>('');

  const [trackedOrderId, setTrackedOrderId] = useState<string | null>(null);

  // Sinkronisasi orders ke localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // Abaikan jika storage penuh / diblokir browser
    }
  }, [orders]);

  const activeStore: StorePartner = useMemo(() => {
    return (
      STORE_PARTNERS.find((store) => store.id === activeStoreId) ?? TB_BLOTONGAN
    );
  }, [activeStoreId]);

  const activeService = useMemo(() => {
    return (
      SERVICE_CATEGORIES.find((s) => s.id === selectedServiceId) ??
      SERVICE_CATEGORIES[0]
    );
  }, [selectedServiceId]);

  const distanceFromStoreKm = useMemo(() => {
    return calculateDistanceKm(
      { lat: activeStore.lat, lng: activeStore.lng },
      customerCoords
    );
  }, [activeStore, customerCoords]);

  const matchingTukangList = useMemo(() => {
    return filterAvailableTukang(
      INITIAL_TUKANG,
      activeStore,
      customerCoords,
      activeService.id
    );
  }, [activeStore, customerCoords, activeService.id]);

  const effectiveTukangId = useMemo(() => {
    if (
      selectedTukangId &&
      matchingTukangList.some((t) => t.id === selectedTukangId)
    ) {
      return selectedTukangId;
    }
    return matchingTukangList[0]?.id;
  }, [selectedTukangId, matchingTukangList]);

  const orderDraft: Omit<FixitOrder, 'id' | 'status' | 'createdAt'> =
    useMemo(() => {
      const safeQty = Math.max(1, quantity);
      const serviceSubtotal = activeService.basePrice * safeQty;
      const materialSubtotal = includeMaterialPackage
        ? activeService.materialPackagePrice * safeQty
        : 0;
      const urgentFee = scheduleType === 'urgent' ? URGENT_FEE : 0;
      const platformFee = PLATFORM_FEE;
      const totalPrice =
        serviceSubtotal + materialSubtotal + urgentFee + platformFee;

      return {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        customerCoords,
        distanceFromStoreKm,
        storeId: activeStore.id,
        serviceId: activeService.id,
        quantity: safeQty,
        includeMaterialPackage,
        scheduleType,
        scheduledDate:
          scheduleType === 'scheduled' ? scheduledDate : undefined,
        scheduledTimeSlot:
          scheduleType === 'scheduled' ? scheduledTimeSlot : undefined,
        notes: notes.trim() || undefined,
        tukangId: effectiveTukangId,
        serviceSubtotal,
        materialSubtotal,
        urgentFee,
        platformFee,
        totalPrice,
      };
    }, [
      quantity,
      activeService,
      includeMaterialPackage,
      scheduleType,
      customerName,
      customerPhone,
      customerAddress,
      customerCoords,
      distanceFromStoreKm,
      activeStore.id,
      scheduledDate,
      scheduledTimeSlot,
      notes,
      effectiveTukangId,
    ]);

  const handleConfirmOrder = () => {
    const timestampSuffix = Date.now().toString().slice(-5);
    const newOrder: FixitOrder = {
      ...orderDraft,
      id: `FX28-${timestampSuffix}`,
      status: 'searching',
      createdAt: new Date().toISOString(),
    };

    setOrders((prev) => [newOrder, ...prev]);
    setTrackedOrderId(newOrder.id);
    setWizardStep(5);
  };

  const handleUpdateOrderStatus = (
    orderId: string,
    nextStatus: OrderStatus
  ) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId ? { ...order, status: nextStatus } : order
      )
    );
  };

  const handleResetWizard = () => {
    setSelectedServiceId(SERVICE_CATEGORIES[0].id);
    setQuantity(1);
    setIncludeMaterialPackage(true);
    setSelectedTukangId(undefined);
    setPhotoFile(null);
    setNotes('');
    setScheduleType('urgent');
    setScheduledDate('');
    setScheduledTimeSlot('');
    setTrackedOrderId(null);
    setWizardStep(1);
  };

  const handleOpenOrderTrackingFromAdmin = (orderId: string) => {
    setTrackedOrderId(orderId);
    setWizardStep(5);
    setActiveRole('customer');
  };

  const trackedOrder = useMemo(() => {
    if (!trackedOrderId) return orders[0];
    return orders.find((o) => o.id === trackedOrderId) ?? orders[0];
  }, [orders, trackedOrderId]);

  const activeOngoingOrdersCount = useMemo(() => {
    return orders.filter((o) => o.status !== 'completed').length;
  }, [orders]);

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 selection:bg-amber-500/30 selection:text-amber-200">
      {/* Ambient subtle radial glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-amber-500/[0.06] blur-3xl" />
      </div>

      <HeaderRoleSwitch
        activeRole={activeRole}
        activeStore={activeStore}
        activeOrderCount={activeOngoingOrdersCount}
        onChangeRole={setActiveRole}
      />

      <main className="relative mx-auto max-w-4xl px-4 py-6 sm:py-8">
        {activeRole === 'admin_tukang' ? (
          <AdminStorePanel
            orders={orders}
            store={activeStore}
            tukangList={INITIAL_TUKANG}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onSelectOrderForTracking={handleOpenOrderTrackingFromAdmin}
          />
        ) : (
          <div className="space-y-6">
            {/* Progress Bar Wizard (Langkah 1 - 4) */}
            {wizardStep < 5 && (
              <div className="rounded-2xl border border-white/10 bg-[#131C31]/90 p-4 shadow-xl shadow-black/25 backdrop-blur-md">
                <div className="grid grid-cols-4 gap-2.5">
                  {[
                    { step: 1, label: 'Layanan' },
                    { step: 2, label: 'Lokasi' },
                    { step: 3, label: 'Kerusakan' },
                    { step: 4, label: 'Konfirmasi' },
                  ].map((item) => {
                    const isCurrent = wizardStep === item.step;
                    const isPassed = wizardStep > item.step;
                    return (
                      <div key={item.step} className="space-y-2">
                        <div
                          className={`h-2 rounded-full transition-all duration-300 ${
                            isPassed
                              ? 'bg-emerald-500 shadow-sm shadow-emerald-500/30'
                              : isCurrent
                              ? 'bg-amber-500 shadow-sm shadow-amber-500/40'
                              : 'bg-slate-800'
                          }`}
                        />
                        <p
                          className={`text-center text-[11px] font-bold tracking-wide ${
                            isCurrent
                              ? 'text-amber-400'
                              : isPassed
                              ? 'text-emerald-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {item.step}. {item.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Konten Step Aktif */}
            <div className="rounded-2xl border border-white/10 bg-[#131C31] p-5 shadow-2xl shadow-black/35 sm:p-6">
              {wizardStep === 1 && (
                <Step1ServiceSelect
                  selectedServiceId={selectedServiceId}
                  quantity={quantity}
                  includeMaterialPackage={includeMaterialPackage}
                  storeName={activeStore.name}
                  onSelectService={(id) => {
                    setSelectedServiceId(id);
                    setSelectedTukangId(undefined);
                  }}
                  onChangeQuantity={setQuantity}
                  onToggleMaterialPackage={setIncludeMaterialPackage}
                  onNext={() => setWizardStep(2)}
                />
              )}

              {wizardStep === 2 && (
                <Step2LocationRadius
                  store={activeStore}
                  selectedServiceId={selectedServiceId}
                  tukangList={INITIAL_TUKANG}
                  customerName={customerName}
                  customerPhone={customerPhone}
                  customerAddress={customerAddress}
                  customerCoords={customerCoords}
                  selectedTukangId={effectiveTukangId}
                  onChangeCustomerName={setCustomerName}
                  onChangeCustomerPhone={setCustomerPhone}
                  onChangeCustomerAddress={setCustomerAddress}
                  onChangeCustomerCoords={setCustomerCoords}
                  onSelectTukang={setSelectedTukangId}
                  onBack={() => setWizardStep(1)}
                  onNext={() => setWizardStep(3)}
                />
              )}

              {wizardStep === 3 && (
                <Step3DamageForm
                  photoFile={photoFile}
                  notes={notes}
                  scheduleType={scheduleType}
                  scheduledDate={scheduledDate}
                  scheduledTimeSlot={scheduledTimeSlot}
                  onChangePhotoFile={setPhotoFile}
                  onChangeNotes={setNotes}
                  onChangeScheduleType={setScheduleType}
                  onChangeScheduledDate={setScheduledDate}
                  onChangeScheduledTimeSlot={setScheduledTimeSlot}
                  onBack={() => setWizardStep(2)}
                  onNext={() => setWizardStep(4)}
                />
              )}

              {wizardStep === 4 && (
                <Step4SummarySafety
                  orderDraft={orderDraft}
                  service={activeService}
                  store={activeStore}
                  assignedTukang={INITIAL_TUKANG.find(
                    (t) => t.id === effectiveTukangId
                  )}
                  onBack={() => setWizardStep(3)}
                  onConfirmOrder={handleConfirmOrder}
                />
              )}

              {wizardStep === 5 && trackedOrder && (
                <Step5OrderTracking
                  order={trackedOrder}
                  service={
                    SERVICE_CATEGORIES.find(
                      (s) => s.id === trackedOrder.serviceId
                    ) ?? SERVICE_CATEGORIES[0]
                  }
                  store={activeStore}
                  assignedTukang={INITIAL_TUKANG.find(
                    (t) => t.id === trackedOrder.tukangId
                  )}
                  onCreateNewOrder={handleResetWizard}
                />
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
