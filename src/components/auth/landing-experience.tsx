"use client";

import { useState, type ReactNode } from "react";
import { PilotFigure } from "@/components/game/pilot/pilot-art";
import { starterCharacters } from "@/lib/starter-characters";
import { CinematicHero } from "./cinematic-hero";
import { FightSection, FleetSection, GardenSection, GearSection } from "./game-sections";
import styles from "./landing-experience.module.css";
import { OperatorShowcase } from "./operator-showcase";
import { useMotionPreference } from "./use-motion-preference";

const FIRST_PILOT = 2;

interface LandingExperienceProps {
  /** The sign-in and sign-up form. */
  children: ReactNode;
  onBoard: () => void;
  onSignIn: () => void;
}

export function LandingExperience({ children, onBoard, onSignIn }: LandingExperienceProps) {
  const isStill = useMotionPreference();
  const [pilot, setPilot] = useState(FIRST_PILOT);

  function goToForm(showForm: () => void) {
    showForm();
    document.getElementById("boarding")?.scrollIntoView({ behavior: isStill ? "instant" : "smooth", block: "start" });
    document.getElementById("boarding-heading")?.focus({ preventScroll: true });
  }

  return (
    <div className={styles.landing}>
      <button type="button" className={styles.skip} onClick={() => goToForm(onSignIn)}>Skip to sign in</button>
      <header className={styles.header}>
        <span className={styles.wordmark}>Bureau 21</span>
        <button type="button" className={styles.quiet} onClick={() => goToForm(onSignIn)}>Sign in</button>
      </header>
      <main>
        <CinematicHero>
          <h1 id="hero-title" className={styles.title}>Bureau 21, a free space game in your browser</h1>
          <p className={styles.lead}>Dress a pilot, train and fight, grow a garden, then build a fleet and take land from other players.</p>
          <button type="button" className={styles.primary} onClick={() => goToForm(onBoard)}>Sign up free</button>
        </CinematicHero>
        <div className={styles.sections}>
          <OperatorShowcase selected={pilot} onSelect={setPilot} />
          <GearSection />
          <FightSection />
          <GardenSection />
          <FleetSection />
          <section id="boarding" className={styles.boarding} aria-labelledby="boarding-heading">
            <div className={styles.invite}>
              <h2 id="boarding-heading" tabIndex={-1}>Start playing for free</h2>
              <p>Make an account, pick your pilot and you are in.</p>
              <PilotFigure slug={starterCharacters[pilot].slug} sizes="(max-width: 760px) 200px, 340px" className={styles.waiting} />
            </div>
            <div className={styles.auth}>{children}</div>
          </section>
        </div>
      </main>
      <footer className={styles.footer}>
        <span className={styles.wordmark}>Bureau 21</span>
        <a href="#hero-title">Back to top</a>
      </footer>
    </div>
  );
}
