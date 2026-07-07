import { verifyAuthenticated } from '@/_lib/auth/auth-guards'
import { updateProfileSchema } from '@/_lib/validations/zod-schemas'
import { handleApiError, successResponse } from '@beehivesud/beehive-utils/server'
import { profileService } from '@/features/profile/server/service'

export async function GET() {
  try {
    const session = await verifyAuthenticated()
    const profile = await profileService.getProfile(session.user.id)
    return successResponse(profile)
  } catch (error) {
    return handleApiError(error, 'GET /api/profile')
  }
}

export async function PUT(request: Request) {
  try {
    const session = await verifyAuthenticated()
    const body = await request.json()
    const validatedData = updateProfileSchema.parse(body)

    const updatedProfile = await profileService.updateProfile(session.user.id, validatedData)

    return successResponse(updatedProfile)
  } catch (error) {
    return handleApiError(error, 'PUT /api/profile')
  }
}
