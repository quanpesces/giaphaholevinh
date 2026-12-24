// Ví dụ gửi Web Push nền (khi người dùng đã đóng trình duyệt) bằng thư viện `web-push`
// Cài đặt: npm install web-push
// Tạo khóa VAPID: npx web-push generate-vapid-keys

const webpush = require('web-push');

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || 'THAY_VAPID_PUBLIC_KEY';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || 'THAY_VAPID_PRIVATE_KEY';

webpush.setVapidDetails('mailto:admin@holevinh.vn', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

async function sendFamilyNotification(subscription, payload) {
  return webpush.sendNotification(subscription, JSON.stringify(payload));
}

module.exports = { sendFamilyNotification };
