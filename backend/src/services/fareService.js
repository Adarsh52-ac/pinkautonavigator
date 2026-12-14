import { DEFAULT_FARE_CONFIG } from '../config/constants.js';
import { FareSetting } from '../models/FareSetting.js';
import { PromoCode } from '../models/PromoCode.js';
import { ApiError } from '../utils/ApiError.js';

export async function getActiveFareSetting(serviceAreaId = null) {
  if (serviceAreaId) {
    const areaFare = await FareSetting.findOne({ serviceAreaId, isActive: true }).sort({ version: -1 });
    if (areaFare) return areaFare;
  }
  let globalFare = await FareSetting.findOne({ serviceAreaId: null, isActive: true }).sort({ version: -1 });
  if (!globalFare) {
    globalFare = await FareSetting.create({
      ...DEFAULT_FARE_CONFIG,
      serviceAreaId: null,
      name: 'Goa Standard Fare',
      isActive: true,
    });
  }
  return globalFare;
}

export async function calculateFare({ distanceKm, durationMin, serviceAreaId = null, promoCodeStr = '', waitingMinutes = 0, additionalCharges = 0 }) {
  const fareConfig = await getActiveFareSetting(serviceAreaId);

  const baseFare = Number(fareConfig.baseFare);
  const distanceCharge = Math.round(distanceKm * fareConfig.perKmRate);
  const timeCharge = Math.round(durationMin * fareConfig.perMinRate);
  const waitingCharge = Math.round(Math.max(0, waitingMinutes) * (fareConfig.waitingChargePerMin || 0));

  const subtotalBeforeMin = baseFare + distanceCharge + timeCharge + waitingCharge + additionalCharges;
  const minimumFareApplied = subtotalBeforeMin < fareConfig.minimumFare;
  const grossFare = Math.max(fareConfig.minimumFare, Math.round(subtotalBeforeMin));

  let discountAmount = 0;
  let appliedPromo = '';
  let promoDoc = null;

  if (promoCodeStr && promoCodeStr.trim()) {
    const now = new Date();
    promoDoc = await PromoCode.findOne({
      code: promoCodeStr.trim().toUpperCase(),
      isActive: true,
      validFrom: { $lte: now },
      validUntil: { $gte: now },
    });

    if (!promoDoc) {
      throw new ApiError(400, 'Promo code is invalid or expired');
    }
    if (promoDoc.usedCount >= promoDoc.usageLimit) {
      throw new ApiError(400, 'Promo code usage limit reached');
    }
    if (grossFare < promoDoc.minRideFare) {
      throw new ApiError(400, `Minimum fare of ₹${promoDoc.minRideFare} required for this promo code`);
    }

    if (promoDoc.discountType === 'PERCENTAGE') {
      discountAmount = Math.min(
        Math.round((grossFare * promoDoc.discountValue) / 100),
        promoDoc.maxDiscountAmount || grossFare
      );
    } else {
      discountAmount = Math.min(promoDoc.discountValue, promoDoc.maxDiscountAmount || promoDoc.discountValue);
    }
    discountAmount = Math.min(discountAmount, grossFare - 10); // Keep at least ₹10 payable
    discountAmount = Math.max(0, Math.round(discountAmount));
    appliedPromo = promoDoc.code;
  }

  const finalFare = Math.max(0, Math.round(grossFare - discountAmount));
  const platformCommissionPercent = Number(fareConfig.platformCommissionPercent);
  const platformCommissionAmount = Math.round((finalFare * platformCommissionPercent) / 100);
  const driverEarningAmount = Math.max(0, finalFare - platformCommissionAmount);

  return {
    fareConfig,
    promoDoc,
    breakdown: {
      baseFare,
      distanceCharge,
      timeCharge,
      waitingCharge,
      additionalCharges,
      discountAmount,
      promoCode: appliedPromo,
      minimumFareApplied,
      estimatedFare: finalFare,
      finalFare,
      platformCommissionPercent,
      platformCommissionAmount,
      driverEarningAmount,
      fareVersion: fareConfig.version,
    },
  };
}
