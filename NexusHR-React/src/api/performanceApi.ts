import { api, getData, getList } from '../lib/api'
import type { GoalInput, NewReview, Review, ScoreCard } from '../types/performance'
import type { Goal } from '../types/selfService'
import type { RatingTrendPoint } from '../types/trend'

// The backend checks every id: you can only see yourself, your own team, or (HR/ADMIN) everyone.
export const getEmployeeGoals = (employeeId: number) => getList<Goal>(`/api/performances/goals/employee/${employeeId}`)
export const getEmployeeReviews = (employeeId: number) => getList<Review>(`/api/performances/reviews/employee/${employeeId}`)
export const getRatingTrend = (employeeId: number) => getList<RatingTrendPoint>(`/api/performances/trend/${employeeId}`)
export const getScoreCard = (employeeId: number) => getData<ScoreCard>(`/api/performances/scorecards/${employeeId}`)

export const createGoal = (goal: GoalInput) => api.post('/api/performances/goals', goal)
export const updateGoal = (id: number, goal: GoalInput) => api.patch(`/api/performances/goals/${id}`, goal)
export const createReview = (review: NewReview) => api.post('/api/performances/reviews', review)
