import type { Goal } from './selfService'

export type GoalStatus = Goal['status']

// GoalRequestDto.java. When updating, we only send the fields that change.
export interface GoalInput {
  employeeId?: number // empty = a goal for myself
  title?: string
  progress?: number
  status?: GoalStatus
  dueDate?: string
}

// ReviewResponseDto.java
export interface Review {
  id: number
  reviewerName: string
  type: 'SELF' | 'MANAGER' | 'PEER'
  rating: number // 1 to 5
  comments: string | null
  submittedAt: string
}

// ReviewRequestDto.java
export interface NewReview {
  employeeId: number
  type: 'SELF' | 'MANAGER'
  rating: number
  comments: string
}

// ScoreCard.java
export interface ScoreCard {
  totalGoals: number
  completedGoals: number
  goalCompletion: number | null // average progress in %, null = no goals
  totalReviews: number
  averageRating: number | null // null = no reviews yet
}
