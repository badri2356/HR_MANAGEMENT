// Where a click on a notification goes. The keys are the values of NotificationType.java.
// A type that is not in this list (DOCUMENT_VERIFIED: no documents screen yet) is not clickable.
const LINKS: Record<string, string> = {
  LEAVE_APPLIED: '/dashboard', // sent to the manager: Approve/Reject is in the "Leave requests" card there
  LEAVE_APPROVED: '/attendance',
  LEAVE_REJECTED: '/attendance',
  PAYROLL_PAID: '/profile#payslips', // ProfilePage scrolls to "My payslips"
  EMPLOYEE_APPROVED: '/profile',
  ANNOUNCEMENT: '/dashboard', // "Announcements" card
  GOAL_DUE: '/performance',
  LEAVE_WAITING: '/dashboard', // same card as LEAVE_APPLIED
}

export function notificationLink(type: string): string | undefined {
  return LINKS[type]
}
