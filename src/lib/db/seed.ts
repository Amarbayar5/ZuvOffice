import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import type { Database } from "./types";
import * as s from "./schema";

/**
 * DEVELOPMENT / DEMO SEED
 * Names, contact details and academic records below are fictional demo data.
 * Never run demo seeding against a production database containing real students.
 */

const DAY_LABELS = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function localDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDays(base: Date, days: number, hour = 9, minute = 0) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

export async function seedDatabase(db: Database, opts?: { force?: boolean }) {
  const existing = await db.select({ id: s.roles.id }).from(s.roles).limit(1);
  if (existing.length > 0 && !opts?.force) return;

  const demoPassword =
    process.env.SEED_ADMIN_PASSWORD ||
    (process.env.NODE_ENV !== "production" || process.env.SEED_DEMO_MODE === "true"
      ? "ZuvOffice#2026"
      : "");
  if (!demoPassword) {
    throw new Error("SEED_ADMIN_PASSWORD is required when seeding in production.");
  }
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@zuvoffice.mn").toLowerCase();
  const passwordHash = await bcrypt.hash(demoPassword, 12);
  const now = new Date();

  /* ───────────── roles & admin ───────────── */
  const roleRows = await db
    .insert(s.roles)
    .values([
      { code: "ADMIN", name: "Системийн администратор", description: "Бүх системийн эрх" },
      { code: "TEACHER", name: "Багш", description: "Өөрийн анги, сурагчдын эрх" },
      { code: "STUDENT", name: "Сурагч", description: "Өөрийн сургалтын мэдээллийн эрх" },
    ])
    .returning();
  const roleId = Object.fromEntries(roleRows.map((r) => [r.code, r.id])) as Record<
    "ADMIN" | "TEACHER" | "STUDENT",
    string
  >;

  const [admin] = await db
    .insert(s.users)
    .values({
      roleId: roleId.ADMIN,
      email: adminEmail,
      passwordHash,
      firstName: "Систем",
      lastName: "Администратор",
      phone: "8806 2134",
      status: "ACTIVE",
      lastLoginAt: addDays(now, -1, 9),
    })
    .returning();

  /* ───────────── teachers ───────────── */
  const teacherSeed = [
    {
      email: "teacher@zuvoffice.mn",
      firstName: "Ариунаа",
      lastName: "Мөнхбат",
      phone: "9901 1122",
      specialization: "Англи хэл, IELTS",
      bio: "Англи хэлний ярианы ур чадвар, IELTS-ийн бэлтгэл чиглэлээр сурагчдад мэдлэг олгодог. Хичээл бүрийг харилцан яриа, бодит нөхцөл байдлын дасгал дээр төвлөрүүлдэг.",
      qualifications: "Англи хэлний багш, IELTS бэлтгэлийн арга зүй",
      code: "ZUV-T-001",
    },
    {
      email: "temuulen@zuvoffice.mn",
      firstName: "Тэмүүлэн",
      lastName: "Батбаяр",
      phone: "9901 2233",
      specialization: "Математик, Программчлал",
      bio: "Математикийн гүнзгийрүүлсэн сургалт болон программчлалын эхлэл чиглэлээр хичээл заадаг. Сурагчдыг асуудал бодох логикоор хандлагаар сургадаг.",
      qualifications: "Математик, компьютерийн ухаан",
      code: "ZUV-T-002",
    },
    {
      email: "nomin@zuvoffice.mn",
      firstName: "Номин",
      lastName: "Цэрэн",
      phone: "9901 3344",
      specialization: "Монгол хэл, бичиг",
      bio: "Монгол хэл бичгийн соёл, эсээ бичих ур чадварын чиглэлээр ажилладаг. Унших соёл, зөв бичгийн дадлыг тогтмолжуулахад анхаардаг.",
      qualifications: "Монгол хэл бичиг, хүмүүнлэгийн ухаан",
      code: "ZUV-T-003",
    },
  ];

  const teacherIds: string[] = [];
  const teacherUserIds: string[] = [];
  for (const t of teacherSeed) {
    const [u] = await db
      .insert(s.users)
      .values({
        roleId: roleId.TEACHER,
        email: t.email,
        passwordHash,
        firstName: t.firstName,
        lastName: t.lastName,
        phone: t.phone,
        status: "ACTIVE",
        lastLoginAt: addDays(now, -1, 8),
      })
      .returning();
    const [tr] = await db
      .insert(s.teachers)
      .values({
        userId: u.id,
        teacherCode: t.code,
        specialization: t.specialization,
        bio: t.bio,
        qualifications: t.qualifications,
        hiredAt: "2023-09-01",
        isPublic: true,
      })
      .returning();
    teacherUserIds.push(u.id);
    teacherIds.push(tr.id);
  }

  /* ───────────── academic year ───────────── */
  await db.insert(s.academicYears).values([
    { name: "2025–2026", startDate: "2025-09-01", endDate: "2026-05-31", isCurrent: false },
    { name: "2026–2027", startDate: "2026-09-01", endDate: "2027-05-31", isCurrent: true },
  ]);
  const [year] = await db
    .select()
    .from(s.academicYears)
    .where(eq(s.academicYears.isCurrent, true))
    .limit(1);

  /* ───────────── courses ───────────── */
  const courseSeed = [
    {
      slug: "angli-helnii-yariany-klub",
      title: "Англи хэлний ярианы клуб",
      summary: "Өдөр тутмын харилцаанд итгэлтэй ярих, сонсох чадвараа бага бүлгээр хөгжүүлэх сургалт.",
      description:
        "Энэхүү сургалт нь сурагчдын англи хэлээр чөлөөтэй харилцах чадварыг хөгжүүлэхэд чиглэнэ. Хичээл бүр бодит амьдралын нөхцөл байдалд суурилсан харилцан яриа, дүрд тоглох дасгал, дуудлагын дасгалаас бүрдэнэ. Бага бүлгийн орчинд сурагч бүр ярих боломжтой.",
      category: "Хэлний сургалт",
      targetAge: "13–17 нас",
      duration: "3 сар · 24 хичээл",
      scheduleText: "Даваа, Лхагва 17:00",
      monthlyFee: 180000,
      capacity: 12,
      status: "PUBLISHED" as const,
      isFeatured: true,
      teacherIdx: 0,
    },
    {
      slug: "ielts-beltgel-band-65",
      title: "IELTS бэлтгэл — Band 6.5+",
      summary: "Speaking, Writing, Reading, Listening дөрвөн ур чадварыг системтэй бэлтгэх эрчимжүүлсэн хөтөлбөр.",
      description:
        "IELTS шалгалтын бүтэц, үнэлгээний шалгууртай танилцаж, ур чадвар бүрээр дадлага хийнэ. Долоо хоног бүр бүтэн загварын шалгалт өгч, бичих даалгаврууддаа дэлгэрэнгүй санал авна. Сурагч бүрийн түвшинд тохирсон бие даалтын төлөвлөгөө гаргана.",
      category: "Хэлний сургалт",
      targetAge: "16+ нас",
      duration: "4 сар · 32 хичээл",
      scheduleText: "Мягмар, Пүрэв 18:00",
      monthlyFee: 250000,
      capacity: 10,
      status: "PUBLISHED" as const,
      isFeatured: true,
      teacherIdx: 0,
    },
    {
      slug: "matematikiin-gunzgiiruulsen-surgalt",
      title: "Математикийн гүнзгийрүүлсэн сургалт",
      summary: "Логик сэтгэлгээ, бодлого бодох арга барилыг хөгжүүлж, хичээлийн амжилтыг дээшлүүлнэ.",
      description:
        "Сургалт нь сургуулийн хөтөлбөрийн гол сэдвүүдийг гүнзгийрүүлэн, нэмэлт логик болон олимпиадын түвшний бодлогуудыг шинжлэхэд чиглэнэ. Сурагчид бодлого бүрийг хэд хэдэн аргаар бодож, шийдлээ тайлбарлах дадлага хийнэ.",
      category: "Математик",
      targetAge: "12–16 нас",
      duration: "4 сар · 32 хичээл",
      scheduleText: "Даваа, Лхагва 16:30",
      monthlyFee: 160000,
      capacity: 12,
      status: "PUBLISHED" as const,
      isFeatured: true,
      teacherIdx: 1,
    },
    {
      slug: "programmchlaliin-ekhlel",
      title: "Программчлалын эхлэл: Scratch & Python",
      summary: "Тоглоомон программаас эхлээд Python хэлээр энгийн програмууд бичиж сурах суурь сургалт.",
      description:
        "Хүүхэд, өсвөр үеийнхэнд зориулсан программчлалын анхны алхам. Эхний хэсэгт Scratch орчинд тоглоом, хүүхэлдэйн төсөл хийж алгоритмын ойлголттой болно. Дараа нь Python хэлээр хувьсагч, нөхцөл, давталт, функц ашиглан жижиг програмууд бүтээнэ.",
      category: "Технологи",
      targetAge: "10–15 нас",
      duration: "3 сар · 24 хичээл",
      scheduleText: "Мягмар, Баасан 16:00",
      monthlyFee: 200000,
      capacity: 10,
      status: "PUBLISHED" as const,
      isFeatured: true,
      teacherIdx: 1,
    },
    {
      slug: "mongol-hel-bichgiin-soel",
      title: "Монгол хэл бичгийн соёл",
      summary: "Зөв бичих, унших ойлголт, эсээний бүтэц, өөрийн санаагаа тодорхой илэрхийлэх чадвар.",
      description:
        "Унших соёл, зөв бичих дадал, эсээний бүтэц, найруулгын гол арга барилуудыг сурагчдын насанд тохируулан заана. Хичээл бүр уншиж ойлгох дасгал болон богино бичвэр бичих дадлагатай.",
      category: "Хүмүүнлэг",
      targetAge: "11–16 нас",
      duration: "2 сар · 16 хичээл",
      scheduleText: "Пүрэв 16:00, Бямба 10:00",
      monthlyFee: 120000,
      capacity: 14,
      status: "PUBLISHED" as const,
      isFeatured: false,
      teacherIdx: 2,
    },
    {
      slug: "eeshiin-matematik",
      title: "ЭЕШ-ийн математикийн бэлтгэл",
      summary: "ЭЕШ-ийн математикийн шалгалтын бүтцэд суурилсан давтлага, загварын сорил, алдааны шинжилгээ.",
      description:
        "ЭЕШ-ийн математикийн шалгалтад бэлдэж буй сурагчдад зориулсан хөтөлбөр. Сэдэв бүрийг товч давтаж, өмнөх жилүүдийн сорилын түвшний бодлогуудыг хугацаатайгаар бодно. Сорилт бүрийн дараа алдааны дүн шинжилгээ хийж, сул сэдвүүдээ нөхөх төлөвлөгөө гаргана.",
      category: "ЭЕШ",
      targetAge: "16–18 нас",
      duration: "5 сар · 40 хичээл",
      scheduleText: "Бямба, Ням 10:00",
      monthlyFee: 300000,
      capacity: 12,
      status: "PUBLISHED" as const,
      isFeatured: false,
      teacherIdx: 1,
    },
    {
      slug: "hvvhediin-logik-setgelgee",
      title: "Хүүхдийн логик сэтгэлгээ",
      summary: "Бага ангийн сурагчдын ажиглах, харьцуулах, дүгнэх чадварыг тоглоомоор хөгжүүлэх хөтөлбөр.",
      description:
        "Тоглоом, оньсон бодлого, бүлгийн даалгавраар хүүхдийн логик сэтгэлгээг хөгжүүлэх хөтөлбөр. Материалыг одоогоор бэлтгэж байна.",
      category: "Хөгжлийн хөтөлбөр",
      targetAge: "7–10 нас",
      duration: "2 сар · 16 хичээл",
      scheduleText: "Бямба 14:00",
      monthlyFee: 140000,
      capacity: 10,
      status: "DRAFT" as const,
      isFeatured: false,
      teacherIdx: 1,
    },
  ];

  const courses = await db
    .insert(s.courses)
    .values(
      courseSeed.map((c) => ({
        slug: c.slug,
        title: c.title,
        summary: c.summary,
        description: c.description,
        category: c.category,
        targetAge: c.targetAge,
        duration: c.duration,
        scheduleText: c.scheduleText,
        monthlyFee: c.monthlyFee,
        capacity: c.capacity,
        status: c.status,
        isFeatured: c.isFeatured,
        teacherId: teacherIds[c.teacherIdx],
        createdById: admin.id,
      })),
    )
    .returning();
  const courseBySlug = Object.fromEntries(courses.map((c) => [c.slug, c]));

  /* ───────────── classes & schedules ───────────── */
  const classSeed = [
    {
      code: "ENG-A1",
      name: "Англи хэл — Ярианы клуб A",
      courseSlug: "angli-helnii-yariany-klub",
      teacherIdx: 0,
      room: "201 тоот",
      capacity: 12,
      note: "Даваа, Лхагва",
      schedules: [
        { day: 1, start: "17:00", end: "18:30" },
        { day: 3, start: "17:00", end: "18:30" },
      ],
    },
    {
      code: "ENG-IELTS",
      name: "IELTS Intensive — Band 6.5+",
      courseSlug: "ielts-beltgel-band-65",
      teacherIdx: 0,
      room: "202 тоот",
      capacity: 10,
      note: "Мягмар, Пүрэв",
      schedules: [
        { day: 2, start: "18:00", end: "19:30" },
        { day: 4, start: "18:00", end: "19:30" },
      ],
    },
    {
      code: "MATH-01",
      name: "Математик 9 — Гүнзгийрүүлсэн",
      courseSlug: "matematikiin-gunzgiiruulsen-surgalt",
      teacherIdx: 1,
      room: "101 тоот",
      capacity: 12,
      note: "Даваа, Лхагва",
      schedules: [
        { day: 1, start: "16:30", end: "18:00" },
        { day: 3, start: "16:30", end: "18:00" },
      ],
    },
    {
      code: "CODE-01",
      name: "Python & Scratch Lab",
      courseSlug: "programmchlaliin-ekhlel",
      teacherIdx: 1,
      room: "Компьютерийн танхим",
      capacity: 10,
      note: "Мягмар, Баасан",
      schedules: [
        { day: 2, start: "16:00", end: "17:30" },
        { day: 5, start: "16:00", end: "17:30" },
      ],
    },
    {
      code: "MON-01",
      name: "Монгол хэл бичгийн соёл A",
      courseSlug: "mongol-hel-bichgiin-soel",
      teacherIdx: 2,
      room: "105 тоот",
      capacity: 14,
      note: "Пүрэв, Бямба",
      schedules: [
        { day: 4, start: "16:00", end: "17:30" },
        { day: 6, start: "10:00", end: "11:30" },
      ],
    },
    {
      code: "EESH-01",
      name: "ЭЕШ Математик — Эрчимжүүлсэн",
      courseSlug: "eeshiin-matematik",
      teacherIdx: 1,
      room: "101 тоот",
      capacity: 12,
      note: "Бямба, Ням",
      schedules: [
        { day: 6, start: "10:00", end: "12:00" },
        { day: 7, start: "10:00", end: "12:00" },
      ],
    },
  ];

  const classByCode: Record<string, typeof s.classes.$inferSelect> = {};
  const scheduleRows: (typeof s.schedules.$inferInsert)[] = [];
  const scheduleMeta: { classId: string; day: number; start: string; end: string; teacherUserId: string }[] = [];

  for (const c of classSeed) {
    const course = courseBySlug[c.courseSlug];
    const [cls] = await db
      .insert(s.classes)
      .values({
        code: c.code,
        name: c.name,
        courseId: course.id,
        teacherId: teacherIds[c.teacherIdx],
        academicYearId: year?.id,
        room: c.room,
        capacity: c.capacity,
        scheduleNote: c.note,
        status: "ACTIVE",
        startDate: "2026-09-01",
        endDate: "2027-05-31",
      })
      .returning();
    classByCode[c.code] = cls;
    await db.insert(s.teacherClasses).values({
      teacherId: teacherIds[c.teacherIdx],
      classId: cls.id,
      role: "HOMEROOM",
    });
    for (const sc of c.schedules) {
      scheduleRows.push({
        classId: cls.id,
        dayOfWeek: sc.day,
        startTime: sc.start,
        endTime: sc.end,
        room: c.room,
      });
      scheduleMeta.push({
        classId: cls.id,
        day: sc.day,
        start: sc.start,
        end: sc.end,
        teacherUserId: teacherUserIds[c.teacherIdx],
      });
    }
  }
  await db.insert(s.schedules).values(scheduleRows);

  /* ───────────── students ───────────── */
  const studentSeed = [
    ["Алтанбаяр", "Марал", "2011-04-12", "9-р анги", "Алтанбаяр Батцэцэг", "Эх", "9911 0001"],
    ["Ганбат", "Билгүүн", "2010-11-03", "10-р анги", "Ганбат Оюунчимэг", "Эцэг", "9911 0002"],
    ["Дорж", "Ану-Үжин", "2012-07-21", "8-р анги", "Дорж Сэргэлэн", "Эх", "9911 0003"],
    ["Эрдэнэ", "Тулга", "2011-02-17", "9-р анги", "Эрдэнэ Номин", "Эх", "9911 0004"],
    ["Сүхбат", "Хангай", "2009-09-09", "11-р анги", "Сүхбат Алтанцэцэг", "Эх", "9911 0005"],
    ["Гэлэг", "Номин-Эрдэнэ", "2010-06-30", "10-р анги", "Гэлэг Долгор", "Эх", "9911 0006"],
    ["Очир", "Жавхлан", "2008-12-05", "12-р анги", "Очир Пүрэвсүрэн", "Эцэг", "9911 0007"],
    ["Пүрэв", "Сараа", "2012-03-14", "8-р анги", "Пүрэв Мөнхцэцэг", "Эх", "9911 0008"],
    ["Баяр", "Тэмүүлэн", "2009-05-26", "11-р анги", "Баяр Уранчимэг", "Эх", "9911 0009"],
    ["Наран", "Өргөн", "2011-08-08", "9-р анги", "Наран Баясгалан", "Эцэг", "9911 0010"],
  ];

  const studentIds: string[] = [];
  const studentUserIds: string[] = [];
  const studentUserByEmail: Record<string, string> = {};
  for (let i = 0; i < studentSeed.length; i++) {
    const [lastName, firstName, dob, grade, guardianName, relationship, phone] = studentSeed[i];
    const email = i === 0 ? "student@zuvoffice.mn" : `student${i + 1}@zuvoffice.mn`;
    const [u] = await db
      .insert(s.users)
      .values({
        roleId: roleId.STUDENT,
        email,
        passwordHash,
        firstName,
        lastName,
        phone: `8800 00${pad(i + 1)}`,
        status: "ACTIVE",
        lastLoginAt: addDays(now, -i - 1, 15),
      })
      .returning();
    const [st] = await db
      .insert(s.students)
      .values({
        userId: u.id,
        studentCode: `ZUV-2026-${String(i + 1).padStart(3, "0")}`,
        dateOfBirth: dob,
        grade,
        enrollmentStatus: "ACTIVE",
        enrolledAt: "2026-09-01",
      })
      .returning();
    await db.insert(s.guardians).values({
      studentId: st.id,
      fullName: guardianName,
      relationship,
      phone,
      isPrimary: true,
      isEmergencyContact: true,
    });
    studentIds.push(st.id);
    studentUserIds.push(u.id);
    studentUserByEmail[email] = u.id;
  }

  /* ───────────── class enrollment ───────────── */
  const enrollmentMap: Record<string, number[]> = {
    "ENG-A1": [0, 1, 2, 7],
    "ENG-IELTS": [4, 5, 6, 8],
    "MATH-01": [0, 3, 9, 2],
    "CODE-01": [0, 1, 4, 5],
    "MON-01": [2, 7, 9, 3],
    "EESH-01": [4, 6, 8],
  };
  const enrollmentRows: (typeof s.classStudents.$inferInsert)[] = [];
  for (const [code, idxs] of Object.entries(enrollmentMap)) {
    for (const idx of idxs) {
      enrollmentRows.push({ classId: classByCode[code].id, studentId: studentIds[idx], enrolledAt: "2026-09-01" });
    }
  }
  await db.insert(s.classStudents).values(enrollmentRows);

  /* ───────────── attendance history ───────────── */
  const attendanceSessionRows: (typeof s.attendanceSessions.$inferInsert)[] = [];
  for (let offset = -26; offset <= -1; offset++) {
    const d = addDays(now, offset, 12);
    const iso = localDate(d);
    const jsDay = d.getDay();
    const dow = jsDay === 0 ? 7 : jsDay;
    for (const sc of scheduleMeta.filter((m) => m.day === dow)) {
      attendanceSessionRows.push({
        classId: sc.classId,
        date: iso,
        topic: `${DAY_LABELS[dow]}гийн хичээл — давтлага ба дадлага`,
        takenById: sc.teacherUserId,
        createdAt: addDays(now, offset, Number(sc.end.slice(0, 2)), 40),
        updatedAt: addDays(now, offset, Number(sc.end.slice(0, 2)), 40),
      });
    }
  }
  const attendanceSessions = await db.insert(s.attendanceSessions).values(attendanceSessionRows).returning();
  const classCodeById = Object.fromEntries(
    Object.entries(classByCode).map(([code, cls]) => [cls.id, code]),
  ) as Record<string, string>;
  const teacherUserByClass: Record<string, string> = {};
  for (const c of classSeed) {
    teacherUserByClass[classByCode[c.code].id] = teacherUserIds[c.teacherIdx];
  }

  const attendanceRows: (typeof s.attendance.$inferInsert)[] = [];
  attendanceSessions.forEach((sess, si) => {
    const idxs = enrollmentMap[classCodeById[sess.classId]] || [];
    idxs.forEach((studentIdx, k) => {
      const v = (si * 7 + k * 5 + studentIdx * 3) % 29;
      let status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED" = "PRESENT";
      if (v === 0) status = "ABSENT";
      else if (v === 1 || v === 13) status = "LATE";
      else if (v === 2 && k % 2 === 0) status = "EXCUSED";
      const note =
        status === "LATE"
          ? "Хичээл эхэлснээс хойш 10 минутын дараа ирсэн."
          : status === "EXCUSED"
            ? "Эцэг эхийн хүсэлтээр чөлөөлсөн."
            : status === "ABSENT"
              ? "Урьдчилан мэдэгдээгүй."
              : null;
      attendanceRows.push({
        sessionId: sess.id,
        studentId: studentIds[studentIdx],
        status,
        note: k % 2 === 0 ? note : null,
        noteVisibleToStudent: k % 2 === 0,
        markedById: teacherUserByClass[sess.classId],
        createdAt: sess.createdAt,
        updatedAt: sess.createdAt,
      });
    });
  });
  for (let i = 0; i < attendanceRows.length; i += 200) {
    await db.insert(s.attendance).values(attendanceRows.slice(i, i + 200));
  }

  /* ───────────── grades ───────────── */
  const assessmentTemplates: Record<string, { title: string; type: "QUIZ" | "HOMEWORK" | "EXAMINATION" | "PROJECT" | "PARTICIPATION" | "OTHER" }[]> = {
    "ENG-A1": [
      { title: "Сэдвийн үгсийн сангийн сорил", type: "QUIZ" },
      { title: "Ярианы даалгавар: Миний өдөр", type: "OTHER" },
      { title: "Сонсох ойлголтын даалгавар", type: "HOMEWORK" },
      { title: "Дунд шатны шалгалт", type: "EXAMINATION" },
    ],
    "ENG-IELTS": [
      { title: "Writing Task 2 — Essay", type: "PROJECT" },
      { title: "Reading загвар сорил", type: "QUIZ" },
      { title: "Speaking mock test", type: "OTHER" },
      { title: "Бүтэн загварын шалгалт", type: "EXAMINATION" },
    ],
    "MATH-01": [
      { title: "Функцийн сорил", type: "QUIZ" },
      { title: "Квадрат тэгшитгэлийн даалгавар", type: "HOMEWORK" },
      { title: "Геометрийн бодлогын багц", type: "HOMEWORK" },
      { title: "Сэдвийн шалгалт", type: "EXAMINATION" },
    ],
    "CODE-01": [
      { title: "Алгоритмын сорил", type: "QUIZ" },
      { title: "Scratch төсөл", type: "PROJECT" },
      { title: "Python дасгалын багц", type: "HOMEWORK" },
      { title: "Бүлгийн төсөл", type: "PROJECT" },
    ],
    "MON-01": [
      { title: "Зөв бичгийн сорил", type: "QUIZ" },
      { title: "Унших ойлголтын даалгавар", type: "HOMEWORK" },
      { title: "Эсээний ноорог", type: "PROJECT" },
      { title: "Улирлын шалгалт", type: "EXAMINATION" },
    ],
    "EESH-01": [
      { title: "Сорил №1 — Алгебр", type: "EXAMINATION" },
      { title: "Сорил №2 — Функц", type: "EXAMINATION" },
      { title: "Сэдэвчилсэн даалгавар", type: "HOMEWORK" },
      { title: "Хугацаатай сорил", type: "QUIZ" },
    ],
  };
  const gradeRows: (typeof s.grades.$inferInsert)[] = [];
  classSeed.forEach((c, ci) => {
    const cls = classByCode[c.code];
    const templates = assessmentTemplates[c.code] || [];
    templates.forEach((tpl, ai) => {
      for (const studentIdx of enrollmentMap[c.code]) {
        const bonus = studentIdx === 0 ? 5 : 0;
        const score = Math.min(100, 64 + ((studentIdx * 11 + ai * 7 + ci * 5) % 31) + bonus);
        const assessedAt = localDate(addDays(now, -(9 + ai * 6 + (ci % 3))));
        gradeRows.push({
          studentId: studentIds[studentIdx],
          classId: cls.id,
          assessmentTitle: tpl.title,
          assessmentType: tpl.type,
          score,
          maxScore: 100,
          weight: 100,
          feedback:
            score >= 90
              ? "Маш сайн бэлтгэлтэй, тайлбар тодорхой байна. Цаашид илүү нарийн жишээн дээр ажиллаарай."
              : score >= 80
                ? "Сайн ажилласан. Алдсан оноонуудынхаа шалтгааныг дахин хянаж, дасгал хийгээрэй."
                : "Үндсэн ойлголт бий. Нэмэлт давтлага хийж, багштай зөвлөлдөөрэй.",
          gradedById: teacherUserIds[c.teacherIdx],
          assessedAt,
          publishedAt: addDays(now, -(4 + ai * 6 + (ci % 3)), 10),
          createdAt: addDays(now, -(9 + ai * 6 + (ci % 3)), 19),
          updatedAt: addDays(now, -(4 + ai * 6 + (ci % 3)), 10),
        });
      }
    });
  });
  for (let i = 0; i < gradeRows.length; i += 150) {
    await db.insert(s.grades).values(gradeRows.slice(i, i + 150));
  }

  /* ───────────── assignments, submissions, materials ───────────── */
  const asgIds = {
    speaking: randomUUID(),
    reading: randomUUID(),
    mathHw: randomUUID(),
    python: randomUUID(),
    mathExam: randomUUID(),
    essay: randomUUID(),
  };
  await db.insert(s.assignments).values([
    {
      id: asgIds.speaking,
      title: "Unit 3 — Speaking journal",
      instructions:
        "Энэ долоо хоногийн сэдэв: “Миний чөлөөт цаг”. 2 минутын аудио бичлэг эсвэл 150 үгийн ярианы төлөвлөгөө оруулна уу. Дор хаяж 5 шинэ үг ашигласан байна.",
      category: "Ярианы даалгавар",
      dueAt: addDays(now, 3, 20),
      maxScore: 100,
      status: "PUBLISHED",
      createdById: teacherUserIds[0],
    },
    {
      id: asgIds.reading,
      title: "Reading response #2",
      instructions:
        "Өгөгдсөн нийтлэлийг уншиж, гол санааг 120–150 үгээр дүгнэнэ үү. Хоёр дэмжих жишээг эх бичвэрээс авч иш татаарай.",
      category: "Унших даалгавар",
      dueAt: addDays(now, -4, 20),
      maxScore: 100,
      status: "PUBLISHED",
      createdById: teacherUserIds[0],
    },
    {
      id: asgIds.mathHw,
      title: "Квадрат тэгшитгэлийн даалгавар",
      instructions:
        "Дасгалын номын 24-р хуудасны 1–12-р бодлогыг бодож, бодолтын алхмуудаа бүрэн бичнэ үү. Виет теоремоор шалгах хэсгийг орхиж болохгүй.",
      category: "Гэрийн даалгавар",
      dueAt: addDays(now, 2, 18),
      maxScore: 100,
      status: "PUBLISHED",
      createdById: teacherUserIds[1],
    },
    {
      id: asgIds.python,
      title: "Python: Тооны машин",
      instructions:
        "Дөрвөн үндсэн үйлдэл гүйцэтгэдэг, тэгээр хуваах үед алдааны мессеж харуулдаг тооны машины програмыг бичээрэй. Кодоо .py файлаар хавсаргана уу.",
      category: "Практик даалгавар",
      dueAt: addDays(now, 5, 18),
      maxScore: 100,
      status: "PUBLISHED",
      createdById: teacherUserIds[1],
    },
    {
      id: asgIds.mathExam,
      title: "Дугуйн тэгшитгэлийн шалгалт",
      instructions: "Хичээлийн үеэр бичгээр гүйцэтгэсэн шалгалтын материал.",
      category: "Шалгалт",
      dueAt: addDays(now, -6, 16),
      maxScore: 100,
      status: "PUBLISHED",
      createdById: teacherUserIds[1],
    },
    {
      id: asgIds.essay,
      title: "Монгол зохиолын эссе",
      instructions: "Сонгосон зохиолынхоо гол дүрийн тухай 250 үгийн эссе бичнэ үү.",
      category: "Эсээ",
      dueAt: addDays(now, 9, 18),
      maxScore: 100,
      status: "DRAFT",
      createdById: teacherUserIds[2],
    },
  ]);

  await db.insert(s.assignmentClasses).values([
    { assignmentId: asgIds.speaking, classId: classByCode["ENG-A1"].id },
    { assignmentId: asgIds.speaking, classId: classByCode["ENG-IELTS"].id },
    { assignmentId: asgIds.reading, classId: classByCode["ENG-A1"].id },
    { assignmentId: asgIds.mathHw, classId: classByCode["MATH-01"].id },
    { assignmentId: asgIds.python, classId: classByCode["CODE-01"].id },
    { assignmentId: asgIds.mathExam, classId: classByCode["MATH-01"].id },
    { assignmentId: asgIds.essay, classId: classByCode["MON-01"].id },
  ]);

  await db.insert(s.submissions).values([
    {
      assignmentId: asgIds.reading,
      studentId: studentIds[0],
      status: "REVIEWED",
      textAnswer:
        "Нийтлэлийн гол санаа нь унших дадлыг өдөр тутмын жижиг зуршил болгох хэрэгтэй гэдэгт байна. Бичигч хоёр жишээгээр унших хугацааг тогтмол болгох нь ойлголтыг хэрхэн сайжруулдгийг харуулсан.",
      submittedAt: addDays(now, -6, 19),
      reviewedAt: addDays(now, -4, 11),
      reviewedById: teacherUserIds[0],
      score: 86,
      feedback: "Гол санааг зөв тодорхойлсон. Ишлэлээ хуудсаар нь зааж өгвөл бүр бүрэн болно.",
      createdAt: addDays(now, -6, 19),
      updatedAt: addDays(now, -4, 11),
    },
    {
      assignmentId: asgIds.reading,
      studentId: studentIds[1],
      status: "REVIEWED",
      textAnswer: "Унших нь мэдлэгийг тэлэх гол арга бөгөөд өдөр бүр 20 минут унших нь дадлыг тогтворжуулдаг.",
      submittedAt: addDays(now, -5, 18),
      reviewedAt: addDays(now, -4, 10),
      reviewedById: teacherUserIds[0],
      score: 78,
      feedback: "Санаа тодорхой. Хоёр дахь жишээгээ дэлгэрүүлж бичээрэй.",
      createdAt: addDays(now, -5, 18),
      updatedAt: addDays(now, -4, 10),
    },
    {
      assignmentId: asgIds.reading,
      studentId: studentIds[2],
      status: "SUBMITTED",
      textAnswer: "Нийтлэлд унших дадлыг гэр бүлийн хамтын үйл ажиллагаа болгохыг зөвлөсөн байна.",
      submittedAt: addDays(now, -1, 17),
      createdAt: addDays(now, -1, 17),
      updatedAt: addDays(now, -1, 17),
    },
    {
      assignmentId: asgIds.reading,
      studentId: studentIds[7],
      status: "LATE",
      textAnswer: "Унших нь хүний төсөөллийг хөгжүүлж, шинэ санааг ойлгоход тусалдаг.",
      submittedAt: addDays(now, -1, 21),
      createdAt: addDays(now, -1, 21),
      updatedAt: addDays(now, -1, 21),
    },
    {
      assignmentId: asgIds.speaking,
      studentId: studentIds[1],
      status: "SUBMITTED",
      textAnswer: "Би чөлөөт цагаараа сагсан бөмбөг тоглож, ном уншдаг. Энэ долоо хоногт шинэ найзуудтай танилцсан.",
      submittedAt: addDays(now, -1, 16),
      createdAt: addDays(now, -1, 16),
      updatedAt: addDays(now, -1, 16),
    },
    {
      assignmentId: asgIds.mathExam,
      studentId: studentIds[0],
      status: "REVIEWED",
      textAnswer: "Шалгалтын бодолтуудыг хавсаргав.",
      submittedAt: addDays(now, -6, 16),
      reviewedAt: addDays(now, -3, 12),
      reviewedById: teacherUserIds[1],
      score: 91,
      feedback: "Бодолтын алхмууд бүрэн, зөв байна. Геометрийн хэсэгт цаг хэмнэх дасгал хийгээрэй.",
      createdAt: addDays(now, -6, 16),
      updatedAt: addDays(now, -3, 12),
    },
    {
      assignmentId: asgIds.mathExam,
      studentId: studentIds[3],
      status: "REVIEWED",
      textAnswer: "Шалгалтын бодолтуудыг хавсаргав.",
      submittedAt: addDays(now, -6, 16),
      reviewedAt: addDays(now, -3, 12),
      reviewedById: teacherUserIds[1],
      score: 74,
      feedback: "Үндсэн арга зөв. Тэмдэгтийн алдааг дахин шалгаарай.",
      createdAt: addDays(now, -6, 16),
      updatedAt: addDays(now, -3, 12),
    },
  ]);

  await db.insert(s.learningMaterials).values([
    {
      title: "Unit 3 — Speaking journal загвар",
      description: "Ярианы даалгаврын бүтэц, ашиглах үгсийн жагсаалт.",
      classId: classByCode["ENG-A1"].id,
      assignmentId: asgIds.speaking,
      uploadedById: teacherUserIds[0],
      visibleToStudents: true,
    },
    {
      title: "Квадрат тэгшитгэл — товч томьёо",
      description: "Виетийн теорем болон ялгаварлагчийн давтлагын хураангуй.",
      classId: classByCode["MATH-01"].id,
      uploadedById: teacherUserIds[1],
      visibleToStudents: true,
    },
  ]);

  /* ───────────── teacher notes ───────────── */
  await db.insert(s.teacherNotes).values([
    {
      studentId: studentIds[0],
      teacherId: teacherIds[0],
      category: "Ахиц",
      description: "Ярианы дадлагад идэвхтэй оролцдог. Сүүлийн 3 хичээлд үгсийн сангаа мэдэгдэхүйц баяжуулсан.",
      visibility: "STUDENT_VISIBLE",
    },
    {
      studentId: studentIds[0],
      teacherId: teacherIds[1],
      category: "Анхаарах зүйл",
      description: "Гэрийн даалгавраа тогтмол хийдэг ч бичгээр тайлбарлах хэсэгт алдаа гаргадаг. Нэмэлт дасгал өгөх шаардлагатай.",
      visibility: "PRIVATE",
    },
    {
      studentId: studentIds[3],
      teacherId: teacherIds[1],
      category: "Ерөнхий",
      description: "Хичээлд идэвхтэй. Шалгалтын дараа нэмэлт зөвлөгөө өгсөн.",
      visibility: "ADMIN",
    },
  ]);

  /* ───────────── announcements & notifications ───────────── */
  await db.insert(s.announcements).values([
    {
      title: "2026–2027 оны хичээлийн жилийн бүртгэл эхэллээ",
      body: "Шинэ хичээлийн жилийн сургалтуудад бүртгэл эхэллээ. Англи хэл, математик, программчлал, ЭЕШ-ийн бэлтгэл болон бусад чиглэлээр бага бүлгээр суралцах боломжтой. Бүртгүүлэхийн тулд цахим хуудсаар хүсэлт илгээнэ үү.",
      audienceType: "ALL",
      authorId: admin.id,
      isPinned: true,
      publishedAt: addDays(now, -2, 9),
      createdAt: addDays(now, -2, 9),
    },
    {
      title: "Эцэг эхийн зөвлөгөөн зохион байгуулна",
      body: "Энэ сарын сүүлийн бямба гарагт эцэг эх, асран хамгаалагчдад зориулсан зөвлөгөөн болно. Хүүхдийн сурах дадал, гэрийн орчин, цахим хэрэглээний аюулгүй байдлын талаар ярилцана. Оролцох хүсэлтээ 8806 2134 дугаараар мэдэгдэнэ үү.",
      audienceType: "ALL",
      authorId: admin.id,
      publishedAt: addDays(now, -6, 10),
      createdAt: addDays(now, -6, 10),
    },
    {
      title: "Маргаашын хичээлд бэлтгэх зүйлс",
      body: "Маргаашын хичээлээр Unit 3-ийн ярианы даалгавраа үргэлжлүүлнэ. Speaking journal-ийн ноорог, дэвтэрээ мартахгүй авч ирээрэй.",
      audienceType: "CLASS",
      classId: classByCode["ENG-A1"].id,
      authorId: teacherUserIds[0],
      publishedAt: addDays(now, -1, 16),
      createdAt: addDays(now, -1, 16),
    },
    {
      title: "Компьютерийн танхимын цагийн өөрчлөлт",
      body: "Энэ баасан гарагийн хичээл 16:00 цагт эхэлнэ. Хичээл 2-р давхрын компьютерийн танхимд орно. Хоцрохгүй ирээрэй.",
      audienceType: "CLASS",
      classId: classByCode["CODE-01"].id,
      authorId: teacherUserIds[1],
      publishedAt: addDays(now, -1, 11),
      createdAt: addDays(now, -1, 11),
    },
  ]);

  await db.insert(s.notifications).values([
    {
      userId: studentUserIds[0],
      type: "GRADE",
      title: "Шинэ дүн жагсаалтад нэмэгдлээ",
      body: "«Дугуйн тэгшитгэлийн шалгалт» — 91/100. Багшийн сэтгэгдлийг үзээрэй.",
      link: "/student/grades",
      isRead: false,
      createdAt: addDays(now, -3, 12),
    },
    {
      userId: studentUserIds[0],
      type: "ASSIGNMENT",
      title: "Шинэ даалгавар: Unit 3 — Speaking journal",
      body: "Англи хэлний ярианы даалгавар нэмэгдлээ. Хугацаа: 3 хоногийн дараа.",
      link: "/student/homework",
      isRead: false,
      createdAt: addDays(now, -1, 17),
    },
    {
      userId: studentUserIds[0],
      type: "ANNOUNCEMENT",
      title: "Маргаашын хичээлд бэлтгэх зүйлс",
      body: "Англи хэл — Ярианы клуб A ангийн шинэ зарлал нийтлэгдлээ.",
      link: "/student/announcements",
      isRead: true,
      readAt: addDays(now, -1, 18),
      createdAt: addDays(now, -1, 16),
    },
    {
      userId: studentUserIds[0],
      type: "FEEDBACK",
      title: "Даалгаврын сэтгэгдэл ирлээ",
      body: "Reading response #2 даалгаварт багш сэтгэгдэл бичсэн байна.",
      link: "/student/homework",
      isRead: true,
      readAt: addDays(now, -4, 13),
      createdAt: addDays(now, -4, 11),
    },
    {
      userId: studentUserIds[0],
      type: "PAYMENT",
      title: "Төлбөрийн сануулга",
      body: "2027 оны 1-р сарын сургалтын төлбөр төлөгдөөгүй байна.",
      link: "/student/profile",
      isRead: false,
      createdAt: addDays(now, -1, 9),
    },
    {
      userId: teacherUserIds[0],
      type: "ASSIGNMENT",
      title: "Шалгах хүлээгдэж буй даалгавар",
      body: "Ану-Үжин «Reading response #2» даалгавраа илгээсэн байна.",
      link: "/teacher/homework",
      isRead: false,
      createdAt: addDays(now, -1, 17),
    },
    {
      userId: teacherUserIds[0],
      type: "ASSIGNMENT",
      title: "Шинэ даалгавар илгээгдлээ",
      body: "Билгүүн «Unit 3 — Speaking journal» даалгавраа оруулсан байна.",
      link: "/teacher/homework",
      isRead: false,
      createdAt: addDays(now, -1, 16),
    },
    {
      userId: admin.id,
      type: "APPLICATION",
      title: "Шинэ бүртгэлийн хүсэлт",
      body: "Бат-Эрдэнэ Тэмүүлэн «Англи хэлний ярианы клуб» сургалтад хүсэлт илгээсэн.",
      link: "/admin/applications",
      isRead: false,
      createdAt: addDays(now, -1, 14),
    },
    {
      userId: admin.id,
      type: "SYSTEM",
      title: "Систем амжилттай эхэллээ",
      body: "Анхны өгөгдөл бэлэн боллоо. Тохиргоо, сургалт, хэрэглэгчээ шалгаарай.",
      link: "/admin/settings",
      isRead: false,
      createdAt: addDays(now, -1, 8),
    },
  ]);

  /* ───────────── applications & contact ───────────── */
  const appSeed = [
    {
      code: "ZUV-APP-2026-0001",
      name: "Бат-Эрдэнэ Тэмүүлэн",
      dob: "2012-05-10",
      grade: "8-р анги",
      guardian: "Бат-Эрдэнэ Оюунбилэг",
      phone: "9922 1001",
      email: "parent1@example.com",
      courseSlug: "angli-helnii-yariany-klub",
      message: "Хүүхэд маань англи хэлээр ярих дадлагажуулахыг хүсэж байна.",
      status: "NEW" as const,
      days: -1,
    },
    {
      code: "ZUV-APP-2026-0002",
      name: "Солонго Бямба",
      dob: "2009-08-22",
      grade: "11-р анги",
      guardian: "Бямба Дэлгэрмаа",
      phone: "9922 1002",
      email: "parent2@example.com",
      courseSlug: "ielts-beltgel-band-65",
      message: "Ирэх жил гадаад сургуульд орох зорилготой тул IELTS-д бэлдэхийг хүсэж байна.",
      status: "PENDING" as const,
      days: -3,
    },
    {
      code: "ZUV-APP-2026-0003",
      name: "Хүслэн Түвшин",
      dob: "2013-01-15",
      grade: "7-р анги",
      guardian: "Түвшин Алтантуяа",
      phone: "9922 1003",
      email: "parent3@example.com",
      courseSlug: "programmchlaliin-ekhlel",
      message: "Хүүхэд компьютер, тоглоом сонирхдог. Программчлалын эхлэл сургалтад суухыг хүсэж байна.",
      status: "CONTACTED" as const,
      days: -5,
    },
    {
      code: "ZUV-APP-2026-0004",
      name: "Амарбаясгалан Тулга",
      dob: "2009-03-02",
      grade: "12-р анги",
      guardian: "Амарбаясгалан Сүрэн",
      phone: "9922 1004",
      email: "parent4@example.com",
      courseSlug: "eeshiin-matematik",
      message: "ЭЕШ-ийн математикийн бэлтгэлд элсэх хүсэлтэй.",
      status: "APPROVED" as const,
      days: -8,
    },
    {
      code: "ZUV-APP-2026-0005",
      name: "Гантулга Энх",
      dob: "2014-06-19",
      grade: "6-р анги",
      guardian: "Гантулга Нямсүрэн",
      phone: "9922 1005",
      email: null,
      courseSlug: "matematikiin-gunzgiiruulsen-surgalt",
      message: "Математикийн сургалтад элсүүлэх боломжтой юу?",
      status: "REJECTED" as const,
      days: -10,
    },
  ];
  for (const a of appSeed) {
    const [app] = await db
      .insert(s.applications)
      .values({
        applicationCode: a.code,
        studentFullName: a.name,
        dateOfBirth: a.dob,
        grade: a.grade,
        guardianName: a.guardian,
        guardianPhone: a.phone,
        email: a.email,
        courseId: courseBySlug[a.courseSlug].id,
        message: a.message,
        status: a.status,
        privacyConsent: true,
        consentAt: addDays(now, a.days, 14),
        createdAt: addDays(now, a.days, 14),
        updatedAt: addDays(now, a.days + 1, 10),
      })
      .returning();
    const historyValues: (typeof s.applicationStatusHistory.$inferInsert)[] = [
      {
        applicationId: app.id,
        fromStatus: null,
        toStatus: "NEW",
        note: "Хүсэлт цахимаар ирсэн.",
        changedById: null,
        createdAt: addDays(now, a.days, 14),
      },
    ];
    if (a.status !== "NEW") {
      historyValues.push({
        applicationId: app.id,
        fromStatus: "NEW",
        toStatus: a.status,
        note:
          a.status === "REJECTED"
            ? "Насны шаардлага хүрээгүй тул энэ удаад хүлээж авах боломжгүй."
            : a.status === "APPROVED"
              ? "Утасаар холбогдож, бүлгийн сул орон зайг баталгаажуулсан."
              : a.status === "CONTACTED"
                ? "Утсаар холбогдож, нэмэлт мэдээлэл өгсөн."
                : "Хүсэлтийг хянаж байна.",
        changedById: admin.id,
        createdAt: addDays(now, a.days + 1, 10),
      });
    }
    await db.insert(s.applicationStatusHistory).values(historyValues);
    await db.insert(s.consentRecords).values({
      applicationId: app.id,
      anonymousId: randomUUID(),
      type: "PRIVACY",
      granted: true,
      policyVersion: "2026-01",
      userAgent: "seed",
      createdAt: addDays(now, a.days, 14),
    });
  }

  await db.insert(s.contactMessages).values([
    {
      fullName: "Энхжаргал Болор",
      email: "enkhee@example.com",
      phone: "9933 4455",
      subject: "Хичээлийн хуваарийн талаар",
      message: "Англи хэлний оройн бүлгийн хуваарь, сул орон зайн талаар мэдээлэл авмаар байна.",
      status: "NEW",
      createdAt: addDays(now, -2, 11),
    },
    {
      fullName: "Мөнхзул Түвшин",
      phone: "9933 5566",
      subject: "Төлбөрийн баримт",
      message: "12-р сарын төлбөрийн баримтаа цахимаар авах боломжтой юу?",
      status: "HANDLED",
      createdAt: addDays(now, -5, 15),
      handledAt: addDays(now, -4, 10),
    },
  ]);

  /* ───────────── CMS: news & gallery ───────────── */
  const cats = await db
    .insert(s.newsCategories)
    .values([
      { name: "Зөвлөгөө", slug: "zovlogoo" },
      { name: "Сургалт", slug: "surgalt" },
      { name: "Мэдээ", slug: "medee" },
    ])
    .returning();
  const cat = Object.fromEntries(cats.map((c) => [c.slug, c.id]));

  await db.insert(s.news).values([
    {
      slug: "2026-2027-ony-burtgel-ekhelle",
      title: "2026–2027 оны хичээлийн жилийн бүртгэл эхэллээ",
      excerpt:
        "Англи хэл, математик, программчлал, ЭЕШ-ийн бэлтгэл зэрэг чиглэлээр шинэ хичээлийн жилийн бүртгэл эхэллээ. Бүлгийн орон зай хязгаартай тул урьдчилан хүсэлт илгээнэ үү.",
      content:
        "ЗӨВ ОФФИС боловсролын төв 2026–2027 оны хичээлийн жилийн бүртгэлийг эхлүүллээ. Энэ жил сурагчдын нас, түвшинд тохирсон бага бүлгийн сургалтуудыг санал болгож байна.\n\nАнгли хэлний ярианы клуб, IELTS-ийн бэлтгэл, математикийн гүнзгийрүүлсэн сургалт, программчлалын эхлэл, монгол хэл бичгийн соёл, ЭЕШ-ийн математикийн бэлтгэл гэсэн үндсэн чиглэлүүдээр бүртгэл авч байна.\n\nБүртгүүлэх хүсэлтээ цахим хуудсаар илгээсний дараа манай ажилтан 1–2 ажлын өдрийн дотор холбогдож, бүлгийн хуваарь, сул орон зай, төлбөрийн мэдээллийг өгнө. Хүсэлт илгээх нь сурагчийн бүртгэлийг автоматаар үүсгэхгүй — бүртгэлийг захиргаа баталгаажуулсны дараа идэвхжинэ.\n\nДэлгэрэнгүй мэдээллийг 8806 2134 дугаараар эсвэл zuvoffice@gmail.com хаягаар авна уу.",
      categoryId: cat["medee"],
      imageUrl: "/brand/cover.jpg",
      authorId: admin.id,
      status: "PUBLISHED",
      isFeatured: true,
      publishedAt: addDays(now, -2, 9),
    },
    {
      slug: "suragchid-daa-hiimgiin-dadul-higeh",
      title: "Сурагчдын хичээл хийх дадлыг хэрхэн дэмжих вэ?",
      excerpt:
        "Гэрийн даалгаврыг өдөр тутмын тогтвортой зуршил болгоход эцэг эх, багш хамтран анхаарах 5 энгийн зүйл.",
      content:
        "Сурагчдын амжилтын нэг чухал суурь нь хичээл хийх тогтвортой дадал юм. Дадал нэг өдөрт бий болдоггүй — жижиг, давтагдах алхмуудаар бүрэлддэг.\n\nНэгд, тогтсон цаг, тогтсон орчин. Хичээл хийх цагийг өдөр бүр ижил байлгаж, утаснаас хол, гэрэлтэй ширээний орчин бүрдүүлэх нь анхаарлыг төвлөрүүлэхэд тусална.\n\nХоёрт, даалгаврыг жижиг хэсгүүдэд хуваах. «Математикийн 20 бодлого» гэхээс илүү «эхний 30 минутад 5 бодлого» гэж эхлэх нь сурагчид эхлэхэд хялбар байдаг.\n\nГуравт, үр дүнг биш, оролдлогыг үнэлэх. «Чи маш ухаантай» гэхээс «Чи өнөөдөр хүнд бодлогыг оролдож үзсэн нь сайн байна» гэсэн магтаал нь суралцах тэсвэр тэвчээрийг өсгөдөг.\n\nДөрөвт, багштай тогтмол харилцах. Сурагчийн хичээлийн ахиц, давтлага шаардлагатай сэдвийг багштай сард нэг удаа ярилцаж байх нь чиглэлээ алдахгүй байхад тусална.\n\nТавд, амралтыг үл тоомсорлохгүй байх. Хангалттай унтаж, хөдөлгөөн хийх нь тархины сурах чадварт шууд нөлөөлдөг.",
      categoryId: cat["zovlogoo"],
      imageUrl: "/brand/cover.jpg",
      authorId: admin.id,
      status: "PUBLISHED",
      isFeatured: true,
      publishedAt: addDays(now, -9, 10),
    },
    {
      slug: "ielts-writing-task-2-hereg-tusalagch-zovlogoo",
      title: "IELTS Writing Task 2: эссэгээ илүү тодорхой бичих арга",
      excerpt:
        "Эссэний бүтэц, гол санаагаа дэмжих жишээ, үгсийн сонголт — бичих даалгаврын оноог дээшлүүлэх практик зөвлөгөө.",
      content:
        "IELTS Writing Task 2-т 250 үгтэй эссэ бичих шаардлагатай. Үнэлгээ нь даалгаврыг гүйцэтгэсэн байдал, уялдаа холбоо, үгийн сан, дүрмийн зөв байдал гэсэн дөрвөн шалгуураар хийгддэг.\n\nЭхлээд асуултыг сайтар уншиж, ямар төрлийн эссэ (санал зөвшөөрөх, давуу болон сул талыг харьцуулах, асуудал шийдэл) бичихээ тодорхойл. Дараа нь 5 минутын дотор гол санаа, дэмжих хоёр жишээгээ товч төлөвлө.\n\nОршилд асуултыг өөрийн үгээр дахин томьёолж, байр сууриа нэг өгүүлбэрээр илэрхийл. Үндсэн хэсэг бүр нэг гол санаатай байх бөгөөд түүнийг тайлбар, жишээгээр дэмж. Дүгнэлтэд гол санаануудаа нэгтгэн дүгнэ, шинэ санаа нэмэхээс зайлсхий.\n\nЦаг заавал хяна: 40 минутын даалгаврыг төлөвлөлт, бичих, шалгах гэсэн гурван хэсэгт хуваа. Бичсэн зүйлээ шалгах 3–4 минут үлдээх нь давхардсан үг, дүрмийн алдааг олоход тусална.\n\nБага бүлгийн хичээл дээр бичсэн эссэгээ багштай хамт задлан шинжлэх нь хамгийн хурдан ахих арга юм.",
      categoryId: cat["surgalt"],
      imageUrl: "/brand/cover.jpg",
      authorId: admin.id,
      status: "PUBLISHED",
      isFeatured: false,
      publishedAt: addDays(now, -16, 11),
    },
    {
      slug: "hyvhediin-tsahim-haregl-ee-ayulgui-bolgooh-ni",
      title: "Хүүхдийн цахим хэрэглээг аюулгүй болгох нь",
      excerpt: "Гэрийн интернэт орчинд хүүхдийг хамгаалах энгийн дүрмүүд.",
      content:
        "Хүүхдийн цахим орчин дахь аюулгүй байдал нь гэр бүлийн хамтын хариуцлага юм. Нууц үгээ бусдад хэлэхгүй байх, танихгүй хүнтэй хувийн мэдээлэл хуваалцахгүй байх, сэжигтэй холбоос дээр дарахгүй байх үндсэн дүрмийг хүүхэдтэйгээ нээлттэй ярилцах хэрэгтэй.\n\nЭцэг эхчүүд төхөөрөмжийн эцэг эхийн хяналтыг тохируулж, апп татах эх сурвалжийг хянаж байх нь зүйтэй. Хамгийн чухал нь хүүхэд ямар нэг асуудал гарвал эцэг эхдээ итгэлтэй хандах орчинг бүрдүүлэх юм.",
      categoryId: cat["zovlogoo"],
      imageUrl: null,
      authorId: admin.id,
      status: "DRAFT",
      isFeatured: false,
      publishedAt: null,
    },
  ]);

  await db.insert(s.galleryItems).values([
    {
      title: "ЗӨВ ОФФИС боловсролын төв",
      description: "Хүүхэд, залуусын ирээдүйн төлөө хамтдаа.",
      imageUrl: "/brand/cover.jpg",
      sortOrder: 1,
    },
  ]);

  /* ───────────── finance & certificates ───────────── */
  const [inv1, inv2, inv3] = await db
    .insert(s.invoices)
    .values([
      {
        studentId: studentIds[0],
        title: "Англи хэл — 2026 оны 12-р сар",
        amount: 180000,
        dueDate: localDate(addDays(now, -10)),
        status: "PAID",
      },
      {
        studentId: studentIds[0],
        title: "Англи хэл — 2027 оны 1-р сар",
        amount: 180000,
        dueDate: localDate(addDays(now, 12)),
        status: "UNPAID",
      },
      {
        studentId: studentIds[0],
        title: "Математик — 2027 оны 1-р сар",
        amount: 160000,
        dueDate: localDate(addDays(now, 6)),
        status: "PARTIAL",
      },
    ])
    .returning();
  await db.insert(s.payments).values([
    {
      invoiceId: inv1.id,
      amount: 180000,
      method: "BANK",
      reference: "TXN-20261205-001",
      paidAt: localDate(addDays(now, -12)),
      recordedById: admin.id,
      note: "Хаан банкаар шилжүүлсэн.",
    },
    {
      invoiceId: inv3.id,
      amount: 80000,
      method: "CASH",
      reference: "REC-0042",
      paidAt: localDate(addDays(now, -2)),
      recordedById: admin.id,
      note: "Үлдэгдэл 80,000₮.",
    },
  ]);
  void inv2;

  await db.insert(s.certificates).values({
    certificateNumber: "ZUV-CERT-2026-0001",
    studentId: studentIds[0],
    courseId: courseBySlug["angli-helnii-yariany-klub"].id,
    title: "Англи хэлний ярианы клуб — 1-р шат",
    description: "Ярианы ур чадварын 1-р шатны сургалтыг амжилттай дүүргэсэн.",
    issuedAt: localDate(addDays(now, -30)),
    issuedById: admin.id,
  });

  /* ───────────── grading scales & settings ───────────── */
  await db.insert(s.gradingScales).values([
    { name: "Онц сайн", minPercent: 90, maxPercent: 100, gradeLabel: "5", gpa: 4.0, sortOrder: 5 },
    { name: "Сайн", minPercent: 80, maxPercent: 89.99, gradeLabel: "4", gpa: 3.5, sortOrder: 4 },
    { name: "Дундаж", minPercent: 70, maxPercent: 79.99, gradeLabel: "3", gpa: 3.0, sortOrder: 3 },
    { name: "Хангалттай", minPercent: 60, maxPercent: 69.99, gradeLabel: "2", gpa: 2.0, sortOrder: 2 },
    { name: "Сул", minPercent: 0, maxPercent: 59.99, gradeLabel: "1", gpa: 1.0, sortOrder: 1 },
  ]);

  const settingRows: { key: string; value: unknown; group: string; label: string }[] = [
    { key: "org.name", value: "ЗӨВ ОФФИС", group: "organization", label: "Байгууллагын нэр" },
    { key: "org.nameEn", value: "ZUV OFFICE EDUCATION CENTER", group: "organization", label: "Англи нэр" },
    { key: "org.slogan", value: "Хүүхэд, залуусын ирээдүйн төлөө хамтдаа хичээцгээе.", group: "organization", label: "Уриа" },
    { key: "org.established", value: 2023, group: "organization", label: "Байгуулагдсан он" },
    { key: "contact.phone", value: "8806 2134", group: "contact", label: "Утас" },
    { key: "contact.email", value: "zuvoffice@gmail.com", group: "contact", label: "Имэйл" },
    { key: "contact.address", value: "Цэцэрлэг хот, Архангай аймаг, Монгол", group: "contact", label: "Хаяг" },
    { key: "contact.facebook", value: "https://www.facebook.com/ZUVOffice", group: "contact", label: "Facebook" },
    { key: "contact.mapQuery", value: "Tsetserleg, Arkhangai, Mongolia", group: "contact", label: "Газрын зургийн хайлт" },
    { key: "notifications.applicationAlerts", value: true, group: "notifications", label: "Шинэ хүсэлтийн мэдэгдэл" },
    { key: "security.sessionHours", value: 12, group: "security", label: "Session-ийн хугацаа (цаг)" },
    { key: "security.admin2faRequired", value: true, group: "security", label: "Админд 2FA заавал" },
    { key: "grading.passingPercent", value: 60, group: "grading", label: "Тэнцэх хувь" },
    { key: "site.privacyVersion", value: "2026-01", group: "legal", label: "Нууцлалын бодлогын хувилбар" },
  ];
  await db.insert(s.systemSettings).values(settingRows.map((r) => ({ ...r, updatedById: admin.id })));

  /* ───────────── audit log demo entries ───────────── */
  await db.insert(s.auditLogs).values([
    {
      actorId: admin.id,
      actorRole: "ADMIN",
      action: "system.seed",
      entityType: "system",
      entityId: null,
      metadata: { note: "Demo data initialized" },
      ipAddress: "127.0.0.1",
      createdAt: addDays(now, -1, 8),
    },
    {
      actorId: admin.id,
      actorRole: "ADMIN",
      action: "course.published",
      entityType: "course",
      entityId: courseBySlug["angli-helnii-yariany-klub"].id,
      metadata: { title: "Англи хэлний ярианы клуб" },
      ipAddress: "127.0.0.1",
      createdAt: addDays(now, -1, 8, 10),
    },
    {
      actorId: teacherUserIds[0],
      actorRole: "TEACHER",
      action: "grade.created",
      entityType: "grade",
      entityId: null,
      metadata: { classCode: "ENG-A1", count: 4 },
      ipAddress: "127.0.0.1",
      createdAt: addDays(now, -4, 10, 5),
    },
    {
      actorId: teacherUserIds[0],
      actorRole: "TEACHER",
      action: "submission.reviewed",
      entityType: "submission",
      entityId: null,
      metadata: { assignment: "Reading response #2", score: 86 },
      ipAddress: "127.0.0.1",
      createdAt: addDays(now, -4, 11, 2),
    },
  ]);
}
