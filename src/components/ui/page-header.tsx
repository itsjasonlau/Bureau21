import type { ReactNode } from "react";
import { Breadcrumb, type Crumb } from "./breadcrumb";

interface PageHeaderProps {
  title: string;
  /** One plain sentence on what this place is for. */
  description?: string;
  trail: Crumb[];
  /** Right of the title, such as what the player can still spend here. */
  children?: ReactNode;
}

/** The top of every station page: where you are, what it is for. */
export function PageHeader({ title, description, trail, children }: PageHeaderProps) {
  return (
    <header>
      <Breadcrumb items={[...trail, { label: title }]} />
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <h1 className="font-display text-2xl text-ink sm:text-3xl">{title}</h1>
          {description ? <p className="mt-1.5 max-w-[56ch] text-[16px] leading-relaxed text-ink-muted">{description}</p> : null}
        </div>
        {children}
      </div>
    </header>
  );
}
