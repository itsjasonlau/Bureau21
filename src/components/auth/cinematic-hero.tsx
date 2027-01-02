"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import styles from "./cinematic-hero.module.css";

/** The station behind the headline, with one of the game's own ships flying past. */
export function CinematicHero({ children }: { children: ReactNode }) {
  const [isPaused, setIsPaused] = useState(false);
  return (
    <section className={styles.hero} aria-labelledby="hero-title" data-paused={isPaused}>
      <Image src="/landing/station-arrival.webp" alt="" fill preload sizes="100vw" className={styles.art} />
      <div className={styles.shade} aria-hidden="true" />
      <div className={styles.flight} aria-hidden="true">
        <Image src="/game/fleet/ships/clerk.webp" alt="" width={1024} height={640} sizes="170px" className={styles.ship} />
      </div>
      <div className={styles.copy}>{children}</div>
      <button type="button" className={styles.pause} onClick={() => setIsPaused(!isPaused)}>
        {isPaused ? "Play motion" : "Pause motion"}
      </button>
    </section>
  );
}
