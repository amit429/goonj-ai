import type { Metadata } from "next";
import Link from "next/link";
import { DemoSignIn } from "@/components/auth/demo-sign-in";
import { Divider } from "@/components/auth/divider";
import { SignInForm } from "@/components/auth/sign-in-form";
import { SocialSignIn } from "@/components/auth/social-sign-in";
import { safeNextPath } from "@/lib/navigation";
import { capabilities } from "@/server/capabilities";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, email } = await searchParams;
  const nextPath = safeNextPath(next);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Welcome back</h1>
        <p className="text-muted-foreground">Sign in and pick up where you left off.</p>
      </header>

      {capabilities.auth.demo && (
        <>
          <DemoSignIn />
          <Divider label="or sign in" />
        </>
      )}

      <SocialSignIn googleEnabled={capabilities.auth.google} next={nextPath} />
      <Divider label="or with email" />
      <SignInForm next={nextPath} email={typeof email === "string" ? email.slice(0, 254) : ""} googleEnabled={capabilities.auth.google} />

      <p className="text-sm text-ink">
        New to Goonj?{" "}
        <Link href={`/signup${next ? `?next=${encodeURIComponent(nextPath)}` : ""}`} className="font-semibold text-violet hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
