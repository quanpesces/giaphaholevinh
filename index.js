const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const webpush = require('web-push');

admin.initializeApp();

const VAPID_PUBLIC_KEY = defineSecret('VAPID_PUBLIC_KEY');
const VAPID_PRIVATE_KEY = defineSecret('VAPID_PRIVATE_KEY');
const VAPID_SUBJECT = defineSecret('VAPID_SUBJECT');

exports.sendPushOnAnnouncementQueue = onDocumentCreated(
  {
    document: 'pushQueue/{docId}',
    secrets: [VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT],
    region: 'asia-southeast1'
  },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const item = snap.data() || {};
    if (item.status && item.status !== 'pending') return;

    webpush.setVapidDetails(
      VAPID_SUBJECT.value() || 'mailto:admin@example.com',
      VAPID_PUBLIC_KEY.value(),
      VAPID_PRIVATE_KEY.value()
    );

    const db = admin.firestore();
    const subsSnap = await db.collection('pushSubscriptions').get();
    if (subsSnap.empty) {
      await snap.ref.update({ status: 'no_subscribers', processedAt: new Date().toISOString() });
      return;
    }

    const iconPrefix = item.type === 'death' ? '🕯️' : '📢';
    const dateSuffix = item.date ? ` (${item.date}${item.calendar ? ' ' + item.calendar : ''})` : '';
    const payload = JSON.stringify({
      title: `${iconPrefix} ${item.title || 'Thông báo mới'}${dateSuffix}`,
      body: item.content || 'Thông báo mới từ dòng họ Lê Vinh.',
      icon: './icon-ho-le-vinh.svg',
      badge: './icon-ho-le-vinh.svg',
      tag: item.announcementId || event.params.docId,
      url: 'https://giaphaholevinh.firebaseapp.com/'
    });

    let sentCount = 0;
    let failedCount = 0;
    const tasks = [];

    subsSnap.forEach((docSnap) => {
      const data = docSnap.data() || {};
      const sub = data.subscription;
      if (!sub || !sub.endpoint) return;

      const p = webpush
        .sendNotification(sub, payload)
        .then(() => {
          sentCount += 1;
        })
        .catch(async (err) => {
          failedCount += 1;
          if (err && (err.statusCode === 404 || err.statusCode === 410)) {
            await docSnap.ref.delete().catch(() => {});
          }
        });
      tasks.push(p);
    });

    await Promise.all(tasks);

    await snap.ref.update({
      status: sentCount > 0 ? 'sent' : 'failed',
      sentCount,
      failedCount,
      processedAt: new Date().toISOString()
    });
  }
);
