'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ThemeToggle } from '@/components/theme/ThemeToggle'
import { RegisterForm } from '@/features/auth/components'
import { useRegisterForm } from '@/features/auth/hooks/useRegisterForm'
import { HexagonBackground } from '@/components/ui/hexagon-bg'

export default function RegisterPage() {
  const { loading, error, success, handleRegister } = useRegisterForm()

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
          <CardTitle>Registrazione</CardTitle>
          <CardDescription>Crea un nuovo account</CardDescription>
        </CardHeader>
        <CardContent>
          <RegisterForm
            onSubmit={handleRegister}
            loading={loading}
            error={error}
            success={success}
          />
        </CardContent>
      </Card>
    </HexagonBackground>
  )
}
