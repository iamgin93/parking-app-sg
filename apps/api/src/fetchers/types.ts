import type { RateStructureUnion, OperatorType, PaymentMethod } from "@parksmart/shared";

export interface SeedCarparkEntry {
  externalId: string;
  name: string;
  operator: string;
  operatorType: OperatorType;
  address: string;
  postalCode: string | null;
  lat: number;
  lng: number;
  totalLots: number | null;
  sheltered: boolean;
  hasEvCharger: boolean;
  hasMotorcycle: boolean;
  hasDisabled: boolean;
  hasBicycle: boolean;
  paymentMethods: PaymentMethod[];
  confidence: number;
  source: string;
  lastVerified: string;
  rates: RateStructureUnion;
  initialOccupancyPct: number;
}
