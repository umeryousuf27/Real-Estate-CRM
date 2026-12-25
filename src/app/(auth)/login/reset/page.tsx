import type { Metadata } from "next";
import { ResetCard } from "@/features/auth/reset-card";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { token } = await searchParams;
  return <ResetCard token={typeof token === "string" ? token : ""} />;
}
