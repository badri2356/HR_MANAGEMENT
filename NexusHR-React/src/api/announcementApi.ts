import { api, getList } from '../lib/api'
import type { Announcement } from '../types/announcement'

// Everyone can read. The backend answers 403 when someone other than HR or ADMIN writes or deletes.
export const getAnnouncements = () => getList<Announcement>('/api/announcements') // newest first
export const createAnnouncement = (news: { title: string; message: string }) => api.post('/api/announcements', news)
export const deleteAnnouncement = (id: number) => api.delete(`/api/announcements/${id}`)
