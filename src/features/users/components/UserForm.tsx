'use client'

import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  createUserSchema,
  updateUserSchema,
  type CreateUserInput,
  type UpdateUserInput,
} from '@/_lib/validations/zod-schemas'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface UserFormProps {
  mode: 'create' | 'edit'
  defaultValues?: Partial<UpdateUserInput & { id: string }>
  onSubmit: (data: CreateUserInput | UpdateUserInput) => Promise<void>
  onCancel?: () => void
  isLoading?: boolean
}

export function UserForm({ mode, defaultValues, onSubmit, onCancel, isLoading }: UserFormProps) {
  const schema = mode === 'create' ? createUserSchema : updateUserSchema

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    control,
  } = useForm<CreateUserInput | UpdateUserInput>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues || {
      role: 'user',
    },
  })

  const selectedRole = useWatch({ control, name: 'role' })

  const actionLabel = mode === 'create' ? 'Create User' : 'Save Changes'
  const submitLabel = isLoading ? 'Saving...' : actionLabel

  return (
    <Card>
      <CardHeader>
        <CardTitle>{mode === 'create' ? 'Create New User' : 'Edit User'}</CardTitle>
        <CardDescription>
          {mode === 'create' ? 'Enter the new user details' : 'Edit user information'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              {...register('email')}
              placeholder="email@example.com"
              disabled={isLoading}
            />
            {errors.email && <p className="text-sm text-red-500">{errors.email.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" {...register('name')} placeholder="Mario Rossi" disabled={isLoading} />
            {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">
              Password {mode === 'edit' && '(leave blank to keep current)'}
            </Label>
            <Input
              id="password"
              type="password"
              {...register('password')}
              placeholder="••••••••"
              disabled={isLoading}
            />
            {errors.password && <p className="text-sm text-red-500">{errors.password.message}</p>}
            {mode === 'create' && (
              <p className="text-xs text-muted-foreground">
                Must contain: uppercase, lowercase, number (min 6 characters)
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Role *</Label>
            <Select
              value={selectedRole || 'user'}
              onValueChange={(value) => setValue('role', value as 'user' | 'admin')}
              disabled={isLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user">User - Standard user</SelectItem>
                <SelectItem value="admin">Admin - Administrator</SelectItem>
              </SelectContent>
            </Select>
            {errors.role && <p className="text-sm text-red-500">{errors.role.message as string}</p>}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-4">
            <Button type="submit" disabled={isLoading} className="w-full sm:w-auto">
              {submitLabel}
            </Button>
            {onCancel && (
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isLoading}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
