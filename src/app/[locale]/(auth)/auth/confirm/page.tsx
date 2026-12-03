import { AuthPage, type AuthPageProps } from '@/features/auth/auth-page';

export default function ConfirmEmailPage(props: AuthPageProps) {
  return <AuthPage {...props} operation="verify" />;
}
