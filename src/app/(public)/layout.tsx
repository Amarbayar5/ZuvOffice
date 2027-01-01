import { getSettings, settingString } from "@/lib/settings";
import { SiteHeader } from "@/components/public/site-header";
import { SiteFooter } from "@/components/public/site-footer";
import { CookieBanner } from "@/components/public/cookie-banner";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  const phone = settingString(settings, "contact.phone", "8806 2134");
  const email = settingString(settings, "contact.email", "zuvoffice@gmail.com");
  const address = settingString(settings, "contact.address", "Цэцэрлэг сум, Архангай аймаг, Монгол");
  const slogan = settingString(
    settings,
    "org.slogan",
    "Хүүхэд, залуусын ирээдүйн төлөө хамтдаа хичээцгээе.",
  );

  return (
    <div className="flex min-h-screen flex-col bg-brand-cream">
      <SiteHeader phone={phone} email={email} address={address.replace(", Монгол", "")} />
      <main className="flex-1">{children}</main>
      <SiteFooter phone={phone} email={email} address={address} slogan={slogan} />
      <CookieBanner />
    </div>
  );
}
