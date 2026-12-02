import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, LogIn, UserPlus } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import todayScreenshot from "@/components/landing/today-screenshot.png";
import styles from "@/components/landing/landing.module.css";

const description = "AMHIL OS brings your tasks, habits, progress, time and money into one private workspace.";

export const metadata: Metadata = { title: "AMHIL OS · Your day, operated.", description };

/** Delay for a staggered entrance. */
const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/**
 * Public landing page at "/". From 768px it is one screen: the bar, a compact centred hero, and a screenshot
 * of the Today screen in the height that is left (its lower edge may be cut and fades out). On phones it
 * scrolls naturally. Static: it reads no session and no data, and its motion is CSS only.
 */
export default function LandingPage() {
  return (
    <div className={clsx(styles.page, "flex min-h-dvh flex-col overflow-hidden md:h-dvh md:min-h-[600px]")}>
      <div aria-hidden="true" className={styles.backdrop}>
        <span className={clsx(styles.blob, styles.blobA)} />
        <span className={clsx(styles.blob, styles.blobB)} />
        <span className={clsx(styles.blob, styles.blobC)} />
      </div>

      <header className={clsx(styles.drop, "shrink-0")}>
        <div className="mx-auto flex h-14 w-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 md:h-16">
          <Link href="/" className="-m-1 flex items-center gap-2.5 rounded-[12px] p-1 text-[16px] font-semibold tracking-[-0.02em] focus-visible:outline-[var(--lime-focus)]">
            {/* eslint-disable-next-line @next/next/no-img-element -- the app's own mark */}
            <img src="/apple-icon.png" alt="" width={30} height={30} className="rounded-[9px]" />
            AMHIL OS
          </Link>
          <nav aria-label="Account" className="flex items-center gap-1.5 sm:gap-3">
            <ThemeToggle />
            <Link href="/app/login" className="inline-flex items-center gap-2 rounded-[10px] px-3 py-2 text-[14.5px] font-medium text-[var(--ink-2)] transition-colors hover:text-[var(--ink)] focus-visible:outline-[var(--lime-focus)]">
              <LogIn size={16} aria-hidden="true" />
              Sign in
            </Link>
            <Link
              href="/app/signup"
              className="hidden h-10 items-center gap-2 rounded-full bg-[var(--lime)] px-5 text-[14.5px] font-semibold text-[var(--on-lime)] transition-[background-color,transform] hover:-translate-y-px hover:bg-[var(--lime-hi)] focus-visible:outline-[var(--lime-focus)] sm:inline-flex"
            >
              <UserPlus size={16} strokeWidth={2.25} aria-hidden="true" />
              Create account
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col items-center px-4 sm:px-6">
        <section aria-labelledby="hero-title" className="flex max-w-[820px] shrink-0 flex-col items-center pt-12 text-center md:pt-[clamp(36px,7vh,84px)]">
          <h1
            id="hero-title"
            className="text-[clamp(38px,10vw,52px)] font-semibold leading-[1.02] tracking-[-0.04em] md:text-[clamp(40px,min(5vw,6.4vh),66px)]"
          >
            <span className={clsx(styles.reveal, "inline-block")} style={delay(80)}>
              Your
            </span>{" "}
            <span className={clsx(styles.reveal, "inline-block")} style={delay(180)}>
              day,
            </span>{" "}
            <span className={clsx(styles.reveal, "relative inline-block whitespace-nowrap")} style={delay(280)}>
              operated
              <span aria-hidden="true" className={clsx(styles.mark, "absolute inset-x-[0.02em] -bottom-[0.03em] h-[0.06em] rounded-full bg-[var(--lime-line)]")} />.
            </span>
          </h1>
          <p
            className={clsx(styles.reveal, "mt-3 max-w-[44rem] text-pretty text-[15.5px] leading-[1.55] text-[var(--ink-2)] md:mt-[clamp(10px,1.8vh,18px)] md:text-[clamp(15.5px,1.9vh,18px)]")}
            style={delay(420)}
          >
            AMHIL OS brings your tasks, habits, progress, time and money into one private workspace, so every morning starts with a clear answer to
            what matters now.
          </p>
          <div className={clsx(styles.reveal, "mt-5 flex w-full flex-col items-stretch gap-2.5 sm:w-auto sm:flex-row sm:items-center md:mt-[clamp(14px,2.6vh,26px)]")} style={delay(540)}>
            <Link
              href="/app/signup"
              className={clsx(
                styles.sheen,
                "group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--lime)] px-6 text-[15px] font-semibold text-[var(--on-lime)] shadow-[0_8px_30px_-8px_rgba(225,252,102,0.55)] transition-[background-color,transform,box-shadow] hover:-translate-y-0.5 hover:bg-[var(--lime-hi)] hover:shadow-[0_12px_36px_-8px_rgba(225,252,102,0.7)] focus-visible:outline-[var(--lime-focus)]"
              )}
            >
              Create your workspace
              <ArrowRight size={16} strokeWidth={2.25} aria-hidden="true" className="relative z-10 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/app/login"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[var(--hair-2)] bg-[var(--glass)] px-6 text-[15px] font-semibold backdrop-blur transition-[background-color,border-color,transform] hover:-translate-y-0.5 hover:border-[var(--hair-3)] hover:bg-[var(--glass-2)] focus-visible:outline-[var(--lime-focus)]"
            >
              <LogIn size={16} aria-hidden="true" />
              Sign in
            </Link>
          </div>
          <p className={clsx(styles.reveal, "mt-3 text-[12.5px] text-[var(--ink-3)] [@media(max-height:960px)_and_(min-width:768px)]:hidden")} style={delay(640)}>
            Private by default · Every new account approved by hand
          </p>
        </section>

        {/* The product: a still of the Today screen with sample content. From 768px the figure is a size container: the
            screenshot is as wide as the space allows (up to a quarter taller than fits), and its lower edge is cut and fades out. */}
        <figure className={clsx(styles.stage, "mt-8 flex w-full items-start justify-center md:mt-[clamp(24px,4vh,44px)] md:min-h-0 md:flex-1 md:[container-type:size]")}>
          <div className={clsx(styles.rise, "relative w-full max-w-[1180px] md:w-[min(100cqw,calc(100cqh*1.25*2314/1516))]")}>
            <span aria-hidden="true" className={styles.halo} />
            <div
              className={clsx(
                styles.fade,
                "relative aspect-[2314/1516] w-full overflow-hidden rounded-t-[14px] border border-b-0 border-[var(--hair-2)] bg-[#101113] shadow-[var(--shot-shadow)] md:max-h-[100cqh] md:rounded-t-[18px]"
              )}
            >
              <span aria-hidden="true" className={styles.beam} />
              <Image
                src={todayScreenshot}
                alt="The AMHIL OS Today screen with sample content: what is due now, habits ticked today, time logged and this month's money, above the task list and the week's habit grid."
                priority
                fill
                sizes="(min-width: 768px) 85vw, 100vw"
                className="object-cover object-top"
              />
            </div>
          </div>
        </figure>
      </main>
    </div>
  );
}
