'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ThemeToggle } from '@/components/theme/ThemeToggle'
import { LoginForm } from '@/features/auth/components'
import { useLoginForm } from '@/features/auth/hooks/useLoginForm'
import { HexagonBackground } from '@/components/ui/hexagon-bg'

export default function LoginPage() {
  const { loading, error, handleLogin } = useLoginForm()

  return (
    <HexagonBackground
      className="min-h-screen flex items-center justify-center p-4"
      hexagonProps={{
        className: `
      before:!bg-primary/10
      dark:before:!bg-primary/15
      hover:before:!bg-primary/10
      dark:hover:!bg-primary/15
    `,
      }}
    >
      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      <Card className="w-full max-w-md relative z-10 bg-background/80 backdrop-blur">
        <CardHeader>
          <CardTitle>Login</CardTitle>
          <CardDescription>Inserisci le tue credenziali per accedere</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm onSubmit={handleLogin} loading={loading} error={error} />
        </CardContent>
      </Card>
    </HexagonBackground>
  )
}
