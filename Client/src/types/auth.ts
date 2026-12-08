export type Role = 'Member' | 'Admin'
export type Permission = 'users.read' | 'users.manage' | 'roles.manage' | 'audit.read'

export interface Profile {
  id: string
  email: string
  fullName: string
  roles: Role[]
  permissions: Permission[]
  mfaEnabled: boolean
}

export interface AccessGrant {
  accessToken: string
  expiresAt: string
  user: Profile
}

export interface ChallengeGrant {
  mfaRequired: true
  challengeToken: string
}
