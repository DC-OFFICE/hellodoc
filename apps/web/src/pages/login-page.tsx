import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { BrandHeader } from '@/components/brand-header';
import { PasswordField } from '@/components/password-field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, ApiError } from '@/lib/api';
import { notify } from '@/lib/notify';
import { useClinicAuth, type ClinicUser } from '@/lib/auth';

const schema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

type FormValues = z.infer<typeof schema>;

export function LoginPage() {
  const navigate = useNavigate();
  const { user, loading, setUser } = useClinicAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: { email: '', password: '' },
  });

  if (!loading && user) {
    if (user.mustChangePassword) {
      return <Navigate to="/change-password" replace />;
    }
    const home =
      user.role === 'clinic_doctor'
        ? '/doctor/worklist'
        : user.role === 'clinic_cashier'
          ? '/billing/invoices'
          : user.role === 'clinic_receptionist'
            ? '/patients'
            : '/dashboard';
    return <Navigate to={home} replace />;
  }

  const onSubmit = form.handleSubmit(
    async (values) => {
      setServerError(null);
      try {
        const result = await api<{ user?: ClinicUser }>('/clinic-auth/login', {
          method: 'POST',
          json: values,
        });
        if (!result.user) throw new Error('Login failed');
        setUser(result.user);
        if (result.user.mustChangePassword) {
          navigate('/change-password', { replace: true });
          return;
        }
        navigate(
          result.user.role === 'clinic_doctor'
            ? '/doctor/worklist'
            : result.user.role === 'clinic_cashier'
              ? '/billing/invoices'
              : result.user.role === 'clinic_receptionist'
                ? '/patients'
                : '/dashboard',
          { replace: true },
        );
      } catch (error) {
        const message = error instanceof ApiError ? error.message : 'Login failed';
        setServerError(message);
        if (!(error instanceof ApiError)) notify.error(message);
      }
    },
    (errors) => notify.formErrors(errors),
  );

  return (
    <div className="flex min-h-screen flex-col">
      <BrandHeader
        right={
          <Link to="/register">
            <Button variant="outline" type="button">Register</Button>
          </Link>
        }
      />
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 animate-rise">
        <Card className="w-full max-w-md">
          <CardHeader>
            <h1 className="text-2xl font-semibold text-foreground">Clinic login</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Sign in with an approved clinic staff account.
            </p>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={onSubmit} noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  aria-invalid={Boolean(form.formState.errors.email)}
                  {...form.register('email')}
                />
                {form.formState.errors.email ? (
                  <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
                ) : null}
              </div>
              <PasswordField
                id="password"
                label="Password"
                autoComplete="current-password"
                {...form.register('password')}
              />
              {serverError ? <p className="text-sm text-red-700">{serverError}</p> : null}
              <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
