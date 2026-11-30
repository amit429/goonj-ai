import type { Metadata } from "next";
import Link from "next/link";
import { DemoSignIn } from "@/components/auth/demo-sign-in";
import { Divider } from "@/components/auth/divider";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { SocialSignIn } from "@/components/auth/social-sign-in";
import { safeNextPath } from "@/lib/navigation";
import { capabilities } from "@/server/capabilities";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignUpPage({ searchParams }: PageProps<"/signup">) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(next);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Create your account</h1>
        <p className="text-muted-foreground">Free for your first 20 voice notes. No card needed.</p>
      </header>

      <SocialSignIn googleEnabled={capabilities.auth.google} next={nextPath} />
      <Divider label="or with email" />
      <SignUpForm next={nextPath} googleEnabled={capabilities.auth.google} />

      {capabilities.auth.demo && (
        <>
          <Divider label="just looking?" />
          <DemoSignIn />
        </>
      )}

      <p className="text-sm leading-relaxed text-muted-foreground">
        By continuing you agree to the <span className="text-violet">Terms</span> and{" "}
        <span className="text-violet">Privacy notice</span>. We only read public Instagram data
        unless you connect your account.
      </p>
      <p className="text-sm text-ink">
        Already have an account?{" "}
        <Link href={`/login${next ? `?next=${encodeURIComponent(nextPath)}` : ""}`} className="font-semibold text-violet hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
