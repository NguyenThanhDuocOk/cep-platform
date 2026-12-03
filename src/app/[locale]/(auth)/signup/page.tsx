import { AuthPage, type AuthPageProps } from '@/features/auth/auth-page';

export default function SignupPage(props: AuthPageProps) {
  return <AuthPage {...props} operation="signup" />;
}
