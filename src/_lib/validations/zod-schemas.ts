import { z } from 'zod'
import {
  passwordAtom,
  emailAtom,
  optionalPasswordAtom,
  optionalEmailAtom,
  optionalFirstNameAtom,
  optionalLastNameAtom,
  roleTypeAtom,
  userIdAtom,
} from './schema-atoms'

export const registerSchema = z
  .object({
    email: emailAtom,
    password: passwordAtom,
    confirmPassword: z.string(),
    firstName: optionalFirstNameAtom,
    lastName: optionalLastNameAtom,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export const createUserSchema = z.object({
  email: emailAtom,
  password: passwordAtom,
  name: z.string().max(60).optional(),
  role: roleTypeAtom,
})

export const updateUserSchema = z.object({
  email: optionalEmailAtom,
  password: optionalPasswordAtom,
  name: z.string().max(60).optional(),
  role: roleTypeAtom.optional(),
})

export const updateProfileSchema = z.object({
  email: optionalEmailAtom,
  password: optionalPasswordAtom,
  name: z.string().max(60).optional(),
})

export const userIdSchema = userIdAtom

export const assignRoleSchema = z.object({
  userId: userIdSchema,
  roleType: roleTypeAtom,
})

export const removeRoleSchema = z.object({
  userId: userIdSchema,
  roleType: roleTypeAtom,
})

export type RegisterInput = z.infer<typeof registerSchema>
export type CreateUserInput = z.infer<typeof createUserSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>
export type AssignRoleInput = z.infer<typeof assignRoleSchema>
export type RemoveRoleInput = z.infer<typeof removeRoleSchema>
