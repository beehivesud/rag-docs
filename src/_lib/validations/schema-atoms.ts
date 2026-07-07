import { z } from 'zod'
import {
  passwordSchema,
  emailSchema,
  firstNameSchema,
  lastNameSchema,
  uuidSchema,
} from '@beehivesud/beehive-utils'

export const passwordAtom = passwordSchema
export const emailAtom = emailSchema
const firstNameAtom = firstNameSchema
const lastNameAtom = lastNameSchema
export const userIdAtom = uuidSchema

export const optionalPasswordAtom = passwordAtom.or(z.literal('')).optional()
export const optionalFirstNameAtom = firstNameAtom.or(z.literal('')).optional()
export const optionalLastNameAtom = lastNameAtom.or(z.literal('')).optional()
export const optionalEmailAtom = emailAtom.optional()

export const roleTypeAtom = z.enum(['user', 'admin'])
