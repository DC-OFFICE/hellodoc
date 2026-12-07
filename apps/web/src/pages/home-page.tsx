import { Link } from 'react-router-dom';
import { ArrowRight, Building2, LayoutDashboard, LogIn, ShieldCheck, Sparkles } from 'lucide-react';
import { BrandHeader } from '@/components/brand-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const STEPS = [
  {
    step: '01',
    title: 'Register Your Dispensary',
    body: 'Submit your clinic details in minutes. Access remains protected until your registration is verified.',
    icon: Building2,
  },
  {
    step: '02',
    title: 'Secure Tenant Provisioning',
    body: 'Once approved by DartCodes, your clinic receives an isolated workspace and dedicated database schema.',
    icon: ShieldCheck,
  },
  {
    step: '03',
    title: 'Manage Daily Operations',
    body: 'Sign in to run appointments, live consultation queues, prescriptions, and billing from one dashboard.',
    icon: LayoutDashboard,
  },
];

export function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 via-background to-background">
      <BrandHeader
        right={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link to="/platform-admin">
                <ShieldCheck className="size-3.5" />
                Platform Admin
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link to="/login">
                <LogIn className="size-3.5" />
                Clinic Login
              </Link>
            </Button>
          </div>
        }
      />

      <main className="mx-auto max-w-6xl px-6 py-16 sm:py-20 animate-rise">
        <section className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold tracking-wide text-primary uppercase">
            <Sparkles className="size-3.5" />
            HelloDoc Clinic Platform
          </div>

          <h1 className="mt-5 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Streamlined clinic management for modern dispensaries
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Register your dispensary to launch an isolated clinic workspace for patient bookings,
            live consultation queues, digital prescriptions, and billing.
          </p>

          <div className="mt-8 flex justify-center">
            <Button
              asChild
              size="lg"
              className="h-11 gap-2 px-6 text-sm font-semibold text-white! hover:text-white! shadow-sm"
            >
              <Link to="/register">
                Register a Dispensary
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </section>

        <section className="mt-16 grid gap-5 md:grid-cols-3">
          {STEPS.map(({ step, title, body, icon: Icon }) => (
            <Card key={step} className="border-border/80 shadow-xs transition-shadow hover:shadow-md">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    STEP {step}
                  </span>
                </div>
                <h2 className="mt-4 text-lg font-semibold text-foreground">{title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
