import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BackButton } from '@/components/action-buttons';
import { PasswordField } from '@/components/password-field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { api, ApiError } from '@/lib/api';
import { useClinicAuth } from '@/lib/auth';

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const { user, refresh } = useClinicAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const homePath =
    user?.role === 'clinic_doctor'
      ? '/doctor/worklist'
      : user?.role === 'clinic_cashier'
        ? '/billing/invoices'
        : user?.role === 'clinic_receptionist'
          ? '/patients'
          : '/dashboard';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!currentPassword || !newPassword) {
      setError('Please fill in your current and new passwords.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await api('/clinic-auth/change-password', {
        method: 'POST',
        json: { currentPassword, newPassword },
      });
      await refresh();
      setMessage('Password updated successfully.');
      navigate(homePath, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Password could not be updated');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-3 py-6">
      {!user?.mustChangePassword ? (
        <div>
          <BackButton to={homePath} label="Back" />
        </div>
      ) : null}
      <Card className="shadow-none">
        <CardHeader>
          <h1 className="text-xl font-semibold">Change password</h1>
          {user?.mustChangePassword ? (
            <p className="text-sm text-muted-foreground">
              You signed in with a temporary password. Please set a new password to continue.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Update your account password.
            </p>
          )}
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <PasswordField
              id="current-password"
              label="Current (temporary) password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <PasswordField
              id="new-password"
              label="New password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <PasswordField
              id="confirm-password"
              label="Confirm new password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Use at least 10 characters with uppercase, lowercase, a number, and a special character.
            </p>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            {message ? <p className="text-sm text-primary">{message}</p> : null}
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Updating…' : 'Update password'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
