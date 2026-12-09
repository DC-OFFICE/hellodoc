import { useEffect, useLayoutEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { AppSidebar } from '@/components/app-sidebar';
import { ModeToggle } from '@/components/mode-toggle';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Separator } from '@/components/ui/separator';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { api } from '@/lib/api';
import { useClinicAuth } from '@/lib/auth';

function titleFromPath(pathname: string): string {
  if (pathname.startsWith('/dashboard')) return 'Clinic dashboard';
  if (pathname.startsWith('/change-password')) return 'Change password';
  if (pathname.startsWith('/doctors')) return 'Doctors';
  if (pathname.startsWith('/sessions')) return 'Sessions';
  if (pathname.startsWith('/patients')) return 'Patients';
  if (pathname.startsWith('/appointments')) return 'Appointments';
  if (pathname.startsWith('/doctor') || pathname.startsWith('/consultations')) return 'Doctor';
  if (pathname.startsWith('/billing') || pathname.startsWith('/settings/billing')) return 'Billing';
  if (pathname.startsWith('/notifications') || pathname.startsWith('/settings/notifications')) {
    return 'Notifications';
  }
  return 'Clinic';
}

function crumbParts(title?: string) {
  if (
    title === 'Sessions' ||
    title === 'Doctors' ||
    title === 'Patients' ||
    title === 'Appointments'
  ) {
    return { root: 'Clinic', page: title };
  }
  return { root: 'HelloDoc', page: title ?? 'Clinic' };
}

export function ClinicLayout({ title }: { title?: string }) {
  const { user, loading } = useClinicAuth();
  const location = useLocation();
  const [clinicName, setClinicName] = useState<string | null>(null);
  const resolvedTitle = title ?? titleFromPath(location.pathname);
  const crumbs = crumbParts(resolvedTitle);

  useLayoutEffect(() => {
    document.documentElement.classList.add('clinic-theme');
    return () => {
      document.documentElement.classList.remove('clinic-theme');
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api<{ clinicName: string }>('/clinic/me', { toast: false })
      .then((me) => {
        if (!cancelled) setClinicName(me.clinicName);
      })
      .catch(() => {
        if (!cancelled) setClinicName(user.clinicName);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Verifying session…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  return (
    <SidebarProvider>
      <AppSidebar clinicName={clinicName} />
      {/* min-w-0: wide tables scroll inside their own container instead of widening the page on tablets. */}
      <SidebarInset className="min-w-0 bg-background">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:px-6">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 h-4" />
          <Breadcrumb className="min-w-0">
            <BreadcrumbList className="flex-nowrap">
              <BreadcrumbItem className="hidden md:block">
                <span className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
                  {crumbs.root}
                </span>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage className="truncate text-xs font-semibold tracking-[0.14em] text-foreground uppercase">
                  {crumbs.page}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ml-auto flex items-center gap-2">
            {clinicName ? (
              <span className="hidden rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-muted-foreground sm:inline-flex">
                {clinicName}
              </span>
            ) : null}
            <ModeToggle />
          </div>
        </header>
        <main className="flex flex-1 flex-col bg-background px-4 py-3 md:px-6 md:py-4 lg:px-8 lg:py-4">
          <div
            key={location.pathname}
            className="animate-page-enter mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-6"
          >
            <Outlet context={{ clinicName }} />
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
