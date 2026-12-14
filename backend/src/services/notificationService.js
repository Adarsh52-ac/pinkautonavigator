import { Notification } from '../models/Notification.js';

let ioInstance = null;

export function setSocketIO(io) {
  ioInstance = io;
}

export function getSocketIO() {
  return ioInstance;
}

export async function createNotification({ userId, type, title, message, data = {}, channels = ['in_app'] }) {
  if (!userId) return null;
  const notification = await Notification.create({
    userId,
    type,
    title,
    message,
    data,
    channelsSent: channels,
  });

  if (ioInstance) {
    ioInstance.to(`user:${String(userId)}`).emit('notification:new', {
      id: notification._id,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      data: notification.data,
      isRead: notification.isRead,
      createdAt: notification.createdAt,
    });
  }

  return notification;
}
