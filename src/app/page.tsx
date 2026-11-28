import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { DemoSignIn } from "@/components/auth/demo-sign-in";
import { Button } from "@/components/ui/button";
import { capabilities } from "@/server/capabilities";
import { getCurrentUser } from "@/server/session";

/**
 * Landing page. A simple version for now; the full marketing page with the
 * live "paste any Instagram link" demo is built last.
 */
export default async function LandingPage() {
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          {user ? (
            <Button asChild>
              <Link href="/home">
                Open workspace <ArrowRight />
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild>
                <Link href="/signup">Create account</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-5 pb-20 text-center">
        <p className="rounded-full bg-lime-soft px-3 py-1 text-sm font-medium text-ink">
          Voice-first · Hindi · English · Hinglish
        </p>
        <h1 className="mt-6 text-5xl font-bold leading-[1.02] tracking-tight text-ink sm:text-7xl">
          Say it.
          <br />
          <span className="rounded-2xl bg-ink px-3 text-lime">Goonj writes it.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
          Your own research team for Instagram. Ask anything about your page, research your niche,
          or brain dump out loud — Goonj answers in clean writing, with the numbers behind it.
        </p>

        {!user && (
          <div className="mt-10 grid w-full max-w-sm gap-3">
            {capabilities.auth.demo && <DemoSignIn />}
            <Button asChild variant="outline" size="xl">
              <Link href="/signup">Create a free account</Link>
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
