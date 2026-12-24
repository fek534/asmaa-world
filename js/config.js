// ضع مفاتيح مشروعك هنا. طالما apiKey فارغ يعمل المشروع في الوضع التجريبي المحلي.
export const FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  appId: '',
  databaseURL: '' // اختياري: لو موجود يُستخدم RTDB لحساب توقيت السيرفر
};
export const FIREBASE_VERSION = '11.10.0';
export const IS_MOCK = !FIREBASE_CONFIG.apiKey;

// اكتب الإيميلات بحروف صغيرة
export const ASMAA_ALLOWED_EMAILS = ['asmaa@example.com'];
export const ADMIN_EMAILS = ['hashem@example.com'];
export const DEV_PREVIEW_ENABLED = true;

export const AVATAR_COLORS = ['#9e2f4f', '#a87c24', '#2f6f6a', '#4a4e9a', '#c25a2c'];

export const DOORS = Array.from({ length: 7 }, (_, i) => {
  const year = 2027 + i;
  return {
    age: 19 + i,
    year,
    opensAt: Date.parse(`${year}-01-25T00:00:00+02:00`),
    archivesAt: Date.parse(`${year}-01-26T00:00:00+02:00`)
  };
});

export const PREVIEWS = {
  day: Date.parse('2027-01-25T12:00:00+02:00'),
  memory: Date.parse('2027-01-26T12:00:00+02:00')
};

export const TEXT = {
  zones: { lobby: 'بهو الأبواب السبعة', memory: 'منطقة الذكريات' },
  status: { locked: 'مقفول', open: 'مفتوح', archived: 'في الذكريات' },
  roles: { asmaa: 'صاحبة العيد', visitor: 'زائر' },
  units: ['يوم', 'ساعة', 'دقيقة', 'ثانية'],
  checking: 'جارٍ التأكد من التوقيت',
  mockNote: 'وضع تجريبي: التوقيت من ساعة الجهاز',
  previewNote: 'معاينة: ده مش الوقت الحقيقي',
  noMemory: 'لسه مفيش ذكريات. أول غرفة هتظهر هنا يوم 26 يناير 2027.',
  soon: 'الغرفة نفسها جاية في المراحل الجاية',
  errLogin: 'الدخول ما تمش. حاول تاني.',
  errFirebase: 'تعذّر تحميل Firebase. تأكد من الإنترنت وحدّث الصفحة.',
  errTime: 'مقدرناش نتأكد من التوقيت، فالأبواب هتفضل مقفولة. تأكد من الإنترنت.',
  errSave: 'تعذّر حفظ البيانات. حاول تاني.'
};
