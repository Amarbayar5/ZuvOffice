import { getDb } from "./db";
import * as s from "./db/schema";

export type SettingsMap = Record<string, unknown>;

export const DEFAULT_SETTINGS: SettingsMap = {
  "org.name": "ЗӨВ ОФФИС",
  "org.nameEn": "ZUV OFFICE EDUCATION CENTER",
  "org.slogan": "Хүүхэд, залуусын ирээдүйн төлөө хамтдаа хичээцгээе.",
  "org.established": 2023,
  "contact.phone": "8806 2134",
  "contact.email": "zuvoffice@gmail.com",
  "contact.address": "Цэцэрлэг сум, Архангай аймаг, Монгол",
  "contact.facebook": "https://www.facebook.com/ZUVOffice",
  "contact.mapQuery": "Tsetserleg, Arkhangai, Mongolia",
  "notifications.applicationAlerts": true,
  "security.sessionHours": 12,
  "security.admin2faRequired": true,
  "grading.passingPercent": 60,
  "site.privacyVersion": "2026-01",
};

export async function getSettings(): Promise<SettingsMap> {
  const db = await getDb();
  const rows = await db.select().from(s.systemSettings);
  const map: SettingsMap = { ...DEFAULT_SETTINGS };
  for (const row of rows) map[row.key] = row.value;
  return map;
}

export function settingString(map: SettingsMap, key: string, fallback = ""): string {
  const v = map[key];
  return typeof v === "string" ? v : fallback;
}

export function settingNumber(map: SettingsMap, key: string, fallback = 0): number {
  const v = Number(map[key]);
  return Number.isFinite(v) ? v : fallback;
}
