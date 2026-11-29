"use client";

import { useId, useState } from "react";
import { Check, Circle, Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkPassword } from "@/lib/validation/password";
import { cn } from "@/lib/utils";

/**
 * A password box with a show/hide button and a live checklist: what is filled in green,
 * what is still missing in grey. Reports whether every rule is met so a form can wait for it.
 */
export function PasswordField({
  label = "Password",
  autoComplete,
  placeholder,
  error,
  mode,
  onValidChange,
}: {
  label?: string;
  autoComplete: "new-password" | "current-password";
  placeholder?: string;
  error?: string;
  /** "create" always shows the checklist; "login" shows it once you type, and never blocks. */
  mode: "create" | "login";
  onValidChange?: (valid: boolean) => void;
}) {
  const id = useId();
  const [value, setValue] = useState("");
  const [shown, setShown] = useState(false);
  const check = checkPassword(value);
  const showList = mode === "create" || value.length > 0;
  const pct = Math.round((check.met / check.rules.length) * 100);
  const strength = check.allMet ? "Strong" : check.met >= 4 ? "Almost there" : check.met >= 2 ? "Getting there" : "Weak";

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm font-medium text-ink">{label}</Label>
      <div className="relative">
        <Input
          id={id}
          name="password"
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={(e) => { setValue(e.target.value); onValidChange?.(checkPassword(e.target.value).allMet); }}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-rules${error ? ` ${id}-error` : ""}`}
          required
          className="h-12 rounded-xl bg-white px-4 pr-12 text-[15px] focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink/10 aria-invalid:border-destructive"
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-ink"
        >
          {shown ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
        </button>
      </div>
      {error && <p id={`${id}-error`} className="text-sm text-destructive">{error}</p>}

      <div id={`${id}-rules`} aria-live="polite">
        {showList && (
          <div className="rounded-xl bg-muted/60 px-3.5 py-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-ink">{mode === "create" ? "Your password needs" : "Password format"}</span>
              <span className={cn("font-semibold", check.allMet ? "text-success" : "text-muted-foreground")}>{value ? strength : ""}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border" aria-hidden>
              <div className={cn("h-full rounded-full transition-all", check.allMet ? "bg-success" : check.met >= 4 ? "bg-orange" : "bg-destructive/70")} style={{ width: `${pct}%` }} />
            </div>
            <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
              {check.rules.map((r) => (
                <li key={r.id} data-met={r.met} className={cn("flex items-center gap-2 text-[13px] transition-colors", r.met ? "text-success" : "text-muted-foreground")}>
                  {r.met ? <Check className="size-3.5 shrink-0" strokeWidth={3} /> : <Circle className="size-3.5 shrink-0" />}
                  <span className={cn(r.met && "font-medium")}>{r.label}<span className="sr-only">{r.met ? ": done" : ": still needed"}</span></span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
