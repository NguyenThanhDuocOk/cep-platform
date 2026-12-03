import { AuthPage, type AuthPageProps } from '@/features/auth/auth-page';

export default function ForgotPasswordPage(props: AuthPageProps) {
  return <AuthPage {...props} operation="forgot" />;
}
