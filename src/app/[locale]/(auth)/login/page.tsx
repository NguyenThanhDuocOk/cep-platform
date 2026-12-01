import { AuthPage, type AuthPageProps } from '@/features/auth/auth-page';

export default function LoginPage(props: AuthPageProps) {
  return <AuthPage {...props} operation="login" />;
}
