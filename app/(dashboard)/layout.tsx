import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PlansLink } from "@/components/account/PlansLink";
import { AccountMenu } from "@/components/account/AccountMenu";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { DashboardHeaderActions } from "@/components/theme/DashboardHeader";
import { PlanProvider } from "@/components/account/PlanProvider";
import { PlansButton, PlansModalProvider } from "@/components/account/PlansModal";
import { MainNav } from "@/components/layout/MainNav";
import { getContent } from "@/components/marketing/content";
import { getLang } from "@/lib/i18n";
import { FEATURE_LABELS, isPlanId, planHas, type PlanId } from "@/lib/plans";
import { Bell, Lock } from "lucide-react";

/** The builder is private: keep it out of search results even if a crawler reaches it. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, plan: true },
  });

  const plan: PlanId = user && isPlanId(user.plan) ? user.plan : "free";
  const pricing = getContent(await getLang()).pricing;

  return (
    <PlanProvider plan={plan}>
    <PlansModalProvider t={pricing}>
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="shrink-0 border-b bg-background">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-6 px-6 py-4">
          <Link href="/dashboard">
          <span className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/questella-logo.svg" alt="" width={37} height={48} className="h-12 w-auto shrink-0" />
            <span className="flex flex-col leading-tight">
              <span className="text-base font-semibold tracking-tight">Questella</span>
              <span className="text-[10px] font-normal tracking-wide text-muted-foreground">Ask. Connect. Discover</span>
            </span>
          </span>
          </Link>
          <MainNav />
          <DashboardHeaderActions>
            <PlansLink />
            {planHas(plan, "notifications") ? (
              <NotificationCenter />
            ) : (
              <PlansButton
                className="relative flex size-8 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
              >
                <Bell className="size-4" aria-label={`${FEATURE_LABELS.notifications}: disponible en Pro`} />
                <Lock className="absolute right-0.5 bottom-0.5 size-2.5" />
              </PlansButton>
            )}
            <AccountMenu
              name={user?.name ?? null}
              email={user?.email ?? session.user.email ?? ""}
              signOutAction={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            />
          </DashboardHeaderActions>
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto bg-background">
        {children}
      </main>
    </div>
    </PlansModalProvider>
    </PlanProvider>
  );
}
