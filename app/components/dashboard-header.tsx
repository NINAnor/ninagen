import Image from "next/image";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function DashboardHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-base-300 bg-base-100/95 shadow-sm backdrop-blur">
      <div className="navbar mx-auto w-full max-w-screen-2xl flex-wrap gap-2 px-4 sm:flex-nowrap sm:gap-4 sm:px-8">
        <a className="flex-none" href="#overview" aria-label="NINAGEN dashboard home">
          <Image
            className="h-auto w-28 sm:w-36"
            src={`${basePath}/genlab-logo.png`}
            alt="NINA Gen — Senter for biodiversitetsgenetikk"
            width={3200}
            height={1382}
            unoptimized
            loading="eager"
          />
        </a>
        <nav className="order-3 flex w-full flex-none items-center justify-center gap-1 sm:order-none sm:ml-auto sm:w-auto" aria-label="Main navigation">
          <a className="btn btn-primary btn-sm" href="#overview" aria-current="page">Overview</a>
          <a className="btn btn-ghost btn-sm" href="#samples">Samples</a>
          <a className="btn btn-ghost btn-sm" href="#analysis">Analyses</a>
        </nav>
      </div>
    </header>
  );
}
