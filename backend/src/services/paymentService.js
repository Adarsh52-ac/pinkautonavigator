import crypto from 'crypto';
import { env } from '../config/env.js';
import { PAYMENT_METHODS, PAYMENT_STATUS, RIDE_STATUS } from '../config/constants.js';
import { Payment } from '../models/Payment.js';
import { Ride } from '../models/Ride.js';
import { recordDriverEarning } from './earningsService.js';
import { createNotification } from './notificationService.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyHmacSignature } from '../utils/crypto.js';

function signSandboxOrder(orderId, amount) {
  return crypto
    .createHmac('sha256', env.jwtAccessSecret)
    .update(`${orderId}|${amount}`)
    .digest('hex');
}

export async function createPaymentOrder({ rideId, customerId, method }) {
  const ride = await Ride.findById(rideId);
  if (!ride) throw new ApiError(404, 'Ride not found');
  if (String(ride.customerId) !== String(customerId)) {
    throw new ApiError(403, 'You can only pay for your own rides');
  }
  if (ride.status !== RIDE_STATUS.COMPLETED) {
    throw new ApiError(400, 'Payment can only be initiated after ride completion');
  }
  if (ride.paymentStatus === PAYMENT_STATUS.PAID) {
    throw new ApiError(400, 'This ride has already been paid');
  }

  const chosenMethod = method || ride.paymentMethod;
  const amount = ride.fareBreakdown.finalFare;

  let existing = await Payment.findOne({ rideId: ride._id, status: PAYMENT_STATUS.PENDING });
  if (!existing) {
    const gatewayOrderId =
      chosenMethod === PAYMENT_METHODS.CASH
        ? `CASH-ORD-${Date.now()}`
        : `ORD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    existing = await Payment.create({
      paymentCode: `PAY-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
      rideId: ride._id,
      customerId: ride.customerId,
      driverId: ride.driverId,
      amount,
      method: chosenMethod,
      status: PAYMENT_STATUS.PENDING,
      gatewayMode: chosenMethod === PAYMENT_METHODS.CASH ? 'cash' : env.paymentMode,
      gatewayOrderId,
      platformCommissionAmount: ride.fareBreakdown.platformCommissionAmount,
      driverEarningAmount: ride.fareBreakdown.driverEarningAmount,
    });
  } else {
    existing.method = chosenMethod;
    existing.amount = amount;
    existing.gatewayMode = chosenMethod === PAYMENT_METHODS.CASH ? 'cash' : env.paymentMode;
    await existing.save();
  }

  ride.paymentMethod = chosenMethod;
  await ride.save();

  const sandboxSignature =
    existing.gatewayMode === 'sandbox'
      ? signSandboxOrder(existing.gatewayOrderId, existing.amount)
      : undefined;

  return {
    payment: existing,
    gatewayMode: existing.gatewayMode,
    gatewayOrderId: existing.gatewayOrderId,
    amount: existing.amount,
    currency: 'INR',
    ...(existing.gatewayMode === 'razorpay' ? { razorpayKeyId: env.razorpay.keyId } : {}),
    ...(sandboxSignature ? { sandboxVerificationToken: sandboxSignature } : {}),
  };
}

export async function verifyPayment({ orderId, paymentId, signature, userId }) {
  const payment = await Payment.findOne({ gatewayOrderId: orderId });
  if (!payment) throw new ApiError(404, 'Payment order not found');

  if (userId && String(payment.customerId) !== String(userId)) {
    throw new ApiError(403, 'Unauthorised payment verification attempt');
  }
  if (payment.status === PAYMENT_STATUS.PAID) {
    return { payment, alreadyPaid: true };
  }
  if (payment.method === PAYMENT_METHODS.CASH) {
    throw new ApiError(400, 'Cash payments must be confirmed by the driver upon collection');
  }

  let verified = false;
  if (payment.gatewayMode === 'razorpay') {
    if (!env.razorpay.keySecret) {
      throw new ApiError(500, 'Payment gateway secret is not configured');
    }
    verified = verifyHmacSignature(`${orderId}|${paymentId}`, signature, env.razorpay.keySecret);
  } else if (payment.gatewayMode === 'sandbox') {
    const expected = signSandboxOrder(payment.gatewayOrderId, payment.amount);
    verified = Boolean(signature && signature === expected);
  }

  if (!verified) {
    payment.status = PAYMENT_STATUS.FAILED;
    payment.failureReason = 'Invalid gateway payment signature';
    await payment.save();

    await Ride.findByIdAndUpdate(payment.rideId, { paymentStatus: PAYMENT_STATUS.FAILED });
    await createNotification({
      userId: payment.customerId,
      type: 'PAYMENT',
      title: 'Payment Verification Failed',
      message: `Payment verification failed for ₹${payment.amount}. Please try again.`,
      data: { rideId: payment.rideId, paymentId: payment._id },
    });

    throw new ApiError(400, 'Payment signature verification failed');
  }

  payment.status = PAYMENT_STATUS.PAID;
  payment.gatewayPaymentId = paymentId || `PAYID-${Date.now()}`;
  payment.transactionId = `TXN-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  payment.receiptNumber = `PRG-RCPT-${Date.now().toString().slice(-7)}`;
  payment.paidAt = new Date();
  await payment.save();

  const ride = await Ride.findByIdAndUpdate(
    payment.rideId,
    { paymentStatus: PAYMENT_STATUS.PAID },
    { new: true }
  );

  if (ride && ride.driverId) {
    await recordDriverEarning({ ride, payment });
  }

  await createNotification({
    userId: payment.customerId,
    type: 'PAYMENT',
    title: 'Payment Successful',
    message: `₹${payment.amount} paid via ${payment.method}. Receipt ${payment.receiptNumber} is ready.`,
    data: { rideId: payment.rideId, paymentId: payment._id, receiptNumber: payment.receiptNumber },
  });

  if (payment.driverId) {
    await createNotification({
      userId: payment.driverId,
      type: 'PAYMENT',
      title: 'Ride Payment Received',
      message: `₹${payment.driverEarningAmount} credited to your earnings for ride.`,
      data: { rideId: payment.rideId, paymentId: payment._id },
    });
  }

  return { payment, ride };
}

export async function confirmCashCollection({ rideId, driverId }) {
  const ride = await Ride.findById(rideId);
  if (!ride) throw new ApiError(404, 'Ride not found');
  if (String(ride.driverId) !== String(driverId)) {
    throw new ApiError(403, 'Only the assigned driver can confirm cash collection');
  }
  if (ride.status !== RIDE_STATUS.COMPLETED) {
    throw new ApiError(400, 'Ride must be completed before confirming cash collection');
  }
  if (ride.paymentMethod !== PAYMENT_METHODS.CASH) {
    throw new ApiError(400, 'This ride is not a cash ride');
  }

  let payment = await Payment.findOne({ rideId: ride._id });
  if (!payment) {
    payment = await Payment.create({
      paymentCode: `PAY-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
      rideId: ride._id,
      customerId: ride.customerId,
      driverId: ride.driverId,
      amount: ride.fareBreakdown.finalFare,
      method: PAYMENT_METHODS.CASH,
      status: PAYMENT_STATUS.PAID,
      gatewayMode: 'cash',
      gatewayOrderId: `CASH-${Date.now()}`,
      transactionId: `CASH-TXN-${Date.now()}`,
      receiptNumber: `PRG-RCPT-${Date.now().toString().slice(-7)}`,
      platformCommissionAmount: ride.fareBreakdown.platformCommissionAmount,
      driverEarningAmount: ride.fareBreakdown.driverEarningAmount,
      paidAt: new Date(),
    });
  } else {
    payment.status = PAYMENT_STATUS.PAID;
    payment.transactionId = payment.transactionId || `CASH-TXN-${Date.now()}`;
    payment.receiptNumber = payment.receiptNumber || `PRG-RCPT-${Date.now().toString().slice(-7)}`;
    payment.paidAt = new Date();
    await payment.save();
  }

  ride.paymentStatus = PAYMENT_STATUS.PAID;
  await ride.save();
  await recordDriverEarning({ ride, payment });

  await createNotification({
    userId: ride.customerId,
    type: 'PAYMENT',
    title: 'Cash Payment Confirmed',
    message: `Driver confirmed ₹${payment.amount} cash payment. Receipt ${payment.receiptNumber} ready.`,
    data: { rideId: ride._id, paymentId: payment._id },
  });

  return { payment, ride };
}

export async function processPaymentWebhook({ rawBody, signature, payload }) {
  const secret = env.razorpay.webhookSecret || env.jwtAccessSecret;
  if (env.paymentMode === 'razorpay' && !env.razorpay.webhookSecret) {
    throw new ApiError(500, 'Webhook secret not configured');
  }
  if (!verifyHmacSignature(rawBody || JSON.stringify(payload), signature, secret)) {
    throw new ApiError(401, 'Invalid webhook signature');
  }

  const orderId = payload?.payload?.payment?.entity?.order_id || payload?.orderId;
  const paymentId = payload?.payload?.payment?.entity?.id || payload?.paymentId;
  const event = payload?.event || 'payment.captured';

  const payment = await Payment.findOne({ gatewayOrderId: orderId });
  if (!payment) throw new ApiError(404, 'Order not found for webhook');

  if (event === 'payment.captured' && payment.status !== PAYMENT_STATUS.PAID) {
    payment.status = PAYMENT_STATUS.PAID;
    payment.gatewayPaymentId = paymentId;
    payment.transactionId = `WH-${Date.now()}`;
    payment.receiptNumber = `PRG-RCPT-${Date.now().toString().slice(-7)}`;
    payment.paidAt = new Date();
    payment.verifiedByWebhook = true;
    await payment.save();

    const ride = await Ride.findByIdAndUpdate(payment.rideId, { paymentStatus: PAYMENT_STATUS.PAID }, { new: true });
    if (ride && ride.driverId) {
      await recordDriverEarning({ ride, payment });
    }
  } else if (event === 'payment.failed') {
    payment.status = PAYMENT_STATUS.FAILED;
    payment.failureReason = 'Gateway reported payment failure';
    await payment.save();
    await Ride.findByIdAndUpdate(payment.rideId, { paymentStatus: PAYMENT_STATUS.FAILED });
  }

  return { processed: true, paymentId: payment._id, status: payment.status };
}
