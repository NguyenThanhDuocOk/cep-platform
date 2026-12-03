import { AuthPage, type AuthPageProps } from '@/features/auth/auth-page';

export default function ResetPasswordPage(props: AuthPageProps) {
  return <AuthPage {...props} operation="reset" />;
}
