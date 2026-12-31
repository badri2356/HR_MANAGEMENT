import { getData } from '../lib/api'
import type { PageResponse } from '../types/api'
import type { AuditFilters, AuditLog } from '../types/audit'

// GET /api/audit-logs  (ADMIN only, newest first)
export function getAuditLogs(filters: AuditFilters, page: number, size: number) {
  // Send only the filters that are filled in: an empty "action=" is not a valid action for the backend
  const active = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ''))
  return getData<PageResponse<AuditLog>>('/api/audit-logs', { ...active, page, size })
}
