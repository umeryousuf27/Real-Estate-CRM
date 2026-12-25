import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginCard } from "@/features/auth/login-card";
import { getViewer } from "@/server/context";

export const metadata: Metadata = { title: "Sign in" };

/** Readable messages for ?error= codes set by redirects (the email-link route). */
const ERRORS: Record<string, string> = {
  link: "That sign-in link has expired or was already used. Ask for a new one.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (await getViewer()) redirect("/dashboard");
  const { error } = await searchParams;
  return <LoginCard initialAlert={typeof error === "string" ? ERRORS[error] : undefined} />;
}
