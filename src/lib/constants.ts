export const TIME_ZONE = "Asia/Ulaanbaatar";

export const SITE = {
  name: "ЗӨВ ОФФИС",
  nameEn: "ZUV OFFICE EDUCATION CENTER",
  slogan: "Хүүхэд, залуусын ирээдүйн төлөө хамтдаа хичээцгээе.",
  established: 2023,
  location: "Цэцэрлэг сум, Архангай аймаг",
  locationFull: "Цэцэрлэг сум, Архангай аймаг, Монгол",
  phone: "8806 2134",
  phoneHref: "tel:+97688062134",
  email: "zuvoffice@gmail.com",
  facebook: "https://www.facebook.com/ZUVOffice",
  mapEmbed:
    "https://www.google.com/maps?q=Tsetserleg%2C%20Arkhangai%2C%20Mongolia&output=embed",
} as const;

export const ROLE_HOME: Record<string, string> = {
  ADMIN: "/admin/dashboard",
  TEACHER: "/teacher/dashboard",
  STUDENT: "/student/dashboard",
};

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Администратор",
  TEACHER: "Багш",
  STUDENT: "Сурагч",
};

export const ATTENDANCE_LABELS: Record<string, string> = {
  PRESENT: "Ирсэн",
  ABSENT: "Тасалсан",
  LATE: "Хоцорсон",
  EXCUSED: "Чөлөөтэй",
};

export const ATTENDANCE_SHORT: Record<string, string> = {
  PRESENT: "И",
  ABSENT: "Т",
  LATE: "Х",
  EXCUSED: "Ч",
};

export const ATTENDANCE_COLORS: Record<string, string> = {
  PRESENT: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ABSENT: "bg-rose-50 text-rose-700 border-rose-200",
  LATE: "bg-amber-50 text-amber-700 border-amber-200",
  EXCUSED: "bg-sky-50 text-sky-700 border-sky-200",
};

export const ASSESSMENT_TYPE_LABELS: Record<string, string> = {
  QUIZ: "Сорил",
  HOMEWORK: "Гэрийн даалгавар",
  EXAMINATION: "Шалгалт",
  PROJECT: "Төсөл",
  PARTICIPATION: "Идэвх оролцоо",
  OTHER: "Бусад",
};

export const SUBMISSION_STATUS_LABELS: Record<string, string> = {
  NOT_SUBMITTED: "Илгээгээгүй",
  SUBMITTED: "Илгээсэн",
  UNDER_REVIEW: "Шалгаж байна",
  REVIEWED: "Шалгасан",
  LATE: "Хоцорсон",
};

export const APPLICATION_STATUS_LABELS: Record<string, string> = {
  NEW: "Шинэ",
  PENDING: "Хүлээгдэж буй",
  CONTACTED: "Холбогдсон",
  APPROVED: "Батлагдсан",
  REJECTED: "Татгалзсан",
};

export const APPLICATION_STATUS_COLORS: Record<string, string> = {
  NEW: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  CONTACTED: "bg-sky-50 text-sky-700 border-sky-200",
  APPROVED: "bg-emerald-600 text-white border-emerald-600",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
};

export const NOTE_VISIBILITY_LABELS: Record<string, string> = {
  PRIVATE: "Зөвхөн багш",
  ADMIN: "Багш ба захиргаа",
  STUDENT_VISIBLE: "Сурагчид харагдана",
};

export const ENROLLMENT_LABELS: Record<string, string> = {
  ACTIVE: "Идэвхтэй",
  PAUSED: "Түр зогссон",
  GRADUATED: "Төгссөн",
  ARCHIVED: "Архивласан",
};

export const CLASS_STATUS_LABELS: Record<string, string> = {
  UPCOMING: "Эхлэх гэж буй",
  ACTIVE: "Идэвхтэй",
  COMPLETED: "Дууссан",
  ARCHIVED: "Архивласан",
};

export const COURSE_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Ноорог",
  PUBLISHED: "Нийтлэгдсэн",
  ARCHIVED: "Архивласан",
};

export const NEWS_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Ноорог",
  PUBLISHED: "Нийтлэгдсэн",
  ARCHIVED: "Архивласан",
};

export const INVOICE_STATUS_LABELS: Record<string, string> = {
  UNPAID: "Төлөөгүй",
  PARTIAL: "Хэсэгчлэн төлсөн",
  PAID: "Төлсөн",
  VOID: "Хүчингүй",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Бэлэн",
  BANK: "Банк",
  CARD: "Карт",
  OTHER: "Бусад",
};

/** ISO weekday numbers: 1 = Monday … 7 = Sunday */
export const WEEKDAYS: { value: number; label: string; short: string }[] = [
  { value: 1, label: "Даваа", short: "Да" },
  { value: 2, label: "Мягмар", short: "Мя" },
  { value: 3, label: "Лхагва", short: "Лх" },
  { value: 4, label: "Пүрэв", short: "Пү" },
  { value: 5, label: "Баасан", short: "Ба" },
  { value: 6, label: "Бямба", short: "Бя" },
  { value: 7, label: "Ням", short: "Ня" },
];

export const GRADE_BANDS = [
  { min: 90, label: "Онц сайн", grade: "5", tone: "text-emerald-700 bg-emerald-50" },
  { min: 80, label: "Сайн", grade: "4", tone: "text-emerald-700 bg-emerald-50" },
  { min: 70, label: "Дундаж", grade: "3", tone: "text-amber-700 bg-amber-50" },
  { min: 60, label: "Хангалттай", grade: "2", tone: "text-amber-700 bg-amber-50" },
  { min: 0, label: "Сул", grade: "1", tone: "text-rose-700 bg-rose-50" },
];

export const COURSE_ACCENTS = [
  { bg: "from-emerald-800 to-emerald-600", soft: "bg-emerald-50 text-emerald-700", key: "book" },
  { bg: "from-teal-800 to-emerald-500", soft: "bg-teal-50 text-teal-700", key: "globe" },
  { bg: "from-[#0b4a3a] to-[#1c8a68]", soft: "bg-lime-50 text-lime-800", key: "sigma" },
  { bg: "from-[#123c35] to-[#2c7a6b]", soft: "bg-cyan-50 text-cyan-700", key: "code" },
  { bg: "from-[#254b3e] to-[#5a8f6b]", soft: "bg-amber-50 text-amber-700", key: "pen" },
  { bg: "from-[#064e3b] to-[#0f766e]", soft: "bg-emerald-50 text-emerald-700", key: "target" },
] as const;
