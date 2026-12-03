import { AuthPage, type AuthPageProps } from '@/features/auth/auth-page';

export default function RecoveryPage(props: AuthPageProps) {
  return <AuthPage {...props} operation="recover" />;
}
