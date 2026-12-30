import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "./reset-form";

export const metadata: Metadata = { title: "Нууц үг шинэчлэх" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (!token) {
    return (
      <div className="animate-fade-up text-center">
        <h1 className="text-2xl font-extrabold text-brand-deeper">Сэргээх токен олдсонгүй</h1>
        <p className="mt-3 text-sm text-slate-500">Нууц үг сэргээх холбоос дутуу эсвэл буруу байна.</p>
        <Link href="/auth/forgot-password" className="mt-5 inline-flex font-semibold text-emerald-700 hover:underline">
          Дахин хүсэлт илгээх
        </Link>
      </div>
    );
  }
  return <ResetPasswordForm token={token} />;
}
