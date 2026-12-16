import { BrandLogo, Loader } from '@restropilot/ui';

export interface AuthLoadingScreenProps {
  message?: string;
}

export function AuthLoadingScreen({ message = 'Verifying session...' }: AuthLoadingScreenProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background px-4 text-foreground">
      <BrandLogo subtitle="Service in Sync" />
      <Loader label={message} size="md" />
    </div>
  );
}
