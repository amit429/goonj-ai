import Link from "next/link";
import { Logo } from "@/components/brand/logo";

/** Split screen from the sign-up design: the pitch on the left, the form on the right. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col gap-4 p-3 sm:p-4 lg:flex-row">
      <aside className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-ink p-6 text-white sm:p-10 lg:w-1/2 lg:p-12">
        <Link href="/" aria-label="Goonj home" className="w-fit">
          <Logo tone="dark" />
        </Link>

        <div className="mt-10 lg:mt-0">
          <h1 className="text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            Say it.
            <br />
            <span className="text-lime">Goonj writes it.</span>
          </h1>
          <p className="mt-5 hidden max-w-lg text-base leading-relaxed text-white/75 sm:block sm:text-lg">
            Your own research team for Instagram: analytics on your page, your niche and any link,
            ideas from your brain dumps, and your deals and calendar — all by talking, in any
            language.
          </p>
        </div>

        <figure className="mt-10 hidden rounded-2xl bg-white/[0.06] p-5 sm:block lg:mt-0">
          <figcaption className="flex items-center gap-2 text-xs text-white/60">
            <span className="size-2 rounded-full bg-red-500" aria-hidden />
            You said · Hinglish
          </figcaption>
          <blockquote className="mt-2 text-[15px] text-white/90">
            &ldquo;Mere travel niche mein abhi kaunse hooks chal rahe hain?&rdquo;
          </blockquote>
          <p className="mt-3 border-t border-white/10 pt-3 text-[15px] leading-relaxed text-white/80">
            <span className="font-semibold text-lime">Price in the first second</span> is breaking
            out: 11 reels at 3.4× their creators&rsquo; usual views.
          </p>
        </figure>
      </aside>

      <main className="surface flex flex-1 items-center justify-center rounded-3xl px-5 py-10 sm:px-10 lg:w-1/2">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
