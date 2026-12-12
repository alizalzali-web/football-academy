import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Shield, UserRound } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FormField } from '@/components/common';
import { Button } from '@/components/ui/button';
import { demoMode } from '@/data/source';
import { roleLabels, type Role } from '@/data/types';
import { Brand } from './layout';

const loginSchema = z.object({
  email: z.email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});
type LoginValues = z.infer<typeof loginSchema>;

export function Login({
  onEnter,
  onLogin,
  error,
  pending,
}: {
  onEnter: (role: Role) => void;
  onLogin: (values: LoginValues) => void;
  error?: string;
  pending: boolean;
}) {
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });
  return (
    <main className="login-page">
      <div className="login-content">
        <Brand />
        <div className="login-form">
          <h1>{demoMode ? 'Explore PitchPro' : 'Welcome back'}</h1>
          <p>
            {demoMode
              ? 'Choose a role to explore the football academy workspace with fictional data.'
              : 'Sign in to your football academy workspace.'}
          </p>
          {demoMode ? (
            <div className="demo-role-list">
              {Object.entries(roleLabels).map(([role, label]) => (
                <button type="button" key={role} onClick={() => onEnter(role as Role)}>
                  <span className="icon-tile tone-mint">
                    <UserRound size={17} />
                  </span>
                  <strong>{label}</strong>
                  <ArrowRight size={17} />
                </button>
              ))}
            </div>
          ) : (
            <form className="login-fields" onSubmit={form.handleSubmit(onLogin)}>
              <FormField label="Email" error={form.formState.errors.email?.message}>
                <input type="email" autoComplete="username" {...form.register('email')} />
              </FormField>
              <FormField label="Password" error={form.formState.errors.password?.message}>
                <input type="password" autoComplete="current-password" {...form.register('password')} />
              </FormField>
              {error && (
                <p className="inline-error" role="alert">
                  {error}
                </p>
              )}
              <Button type="submit" disabled={pending}>
                {pending ? 'Signing in…' : 'Sign in'}
                <ArrowRight size={17} />
              </Button>
            </form>
          )}
        </div>
        <div className="login-note">
          <Shield size={15} />
          {demoMode ? 'Fictional demo records' : 'PitchPro academy workspace'}
        </div>
      </div>
      <div className="login-visual" aria-hidden="true" />
    </main>
  );
}
