import { describe, it, expect } from 'vitest'
import { checkIsSuperAdmin } from '@/constants/roleDefinitions'
import { ROLE_PERMISSIONS, PERMISSIONS } from '@/constants/permissions'
import { ROLE_POWER } from '@/hooks/usePermission'

describe('Security Roles Logic', () => {
  describe('checkIsSuperAdmin', () => {
    it('should identify direct "admin" username as Super Admin', () => {
      expect(checkIsSuperAdmin('any_role', 'admin')).toBe(true)
    })

    it('should identify exact role matches (case-insensitive)', () => {
      expect(checkIsSuperAdmin('super_admin')).toBe(true)
      expect(checkIsSuperAdmin('Admin Tổng')).toBe(true)
      expect(checkIsSuperAdmin('quản trị viên')).toBe(true)
    })

    it('should identify role strings containing keywords', () => {
      expect(checkIsSuperAdmin('Technical Admin')).toBe(true)
      expect(checkIsSuperAdmin('Quản trị hệ thống')).toBe(true)
    })

    it('should reject non-admin roles', () => {
      expect(checkIsSuperAdmin('technician')).toBe(false)
      expect(checkIsSuperAdmin('site_manager')).toBe(false)
      expect(checkIsSuperAdmin('')).toBe(false)
      expect(checkIsSuperAdmin(undefined)).toBe(false)
    })
  })

  describe('Permission Mapping Logic', () => {
    it('Super Admins should have ALL permissions', () => {
      const allPerms = Object.values(PERMISSIONS)
      expect(ROLE_PERMISSIONS['super_admin']).toEqual(allPerms)
      expect(ROLE_PERMISSIONS['admin_tong']).toEqual(allPerms)
    })

    it('Technicians should have restricted permissions', () => {
       const techPerms = ROLE_PERMISSIONS['technician']
       expect(techPerms).toContain(PERMISSIONS.MACHINE_VIEW_ALL)
       expect(techPerms).not.toContain(PERMISSIONS.SETTINGS_MANAGE)
       expect(techPerms).not.toContain(PERMISSIONS.USERS_MANAGE)
    })
  })

  describe('Role Power Levels', () => {
    it('Admins should have power 100', () => {
      expect(ROLE_POWER['super_admin']).toBe(100)
      expect(ROLE_POWER['admin_tong']).toBe(100)
    })

    it('Power levels should be hierarchical', () => {
      expect(ROLE_POWER['super_admin']).toBeGreaterThan(ROLE_POWER['project_admin'])
      expect(ROLE_POWER['project_admin']).toBeGreaterThan(ROLE_POWER['site_manager'])
      expect(ROLE_POWER['site_manager']).toBeGreaterThan(ROLE_POWER['technician'])
      expect(ROLE_POWER['technician']).toBeGreaterThan(ROLE_POWER['observer'])
    })
  })
})
