import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createAnnouncement, deleteAnnouncement, getAnnouncements } from '../api/announcementApi'
import { errorMessage } from '../lib/api'
import { relativeTime } from '../lib/relativeTime'
import type { Announcement } from '../types/announcement'
import { ConfirmButton } from './ConfirmButton'
import { QueryCard } from './QueryCard'
import { ShowFor } from './ShowFor'
import { ListSkeleton } from './Skeleton'
import { TextField } from './TextField'

const ANNOUNCEMENTS_KEY = ['announcements']
const SHOWN = 3

// Company news. Everyone reads it; HR and ADMIN also get "New", and "Delete" on every item.
export function AnnouncementsCard() {
  const query = useQuery({ queryKey: ANNOUNCEMENTS_KEY, queryFn: getAnnouncements })
  const [writing, setWriting] = useState(false)
  const [showAll, setShowAll] = useState(false)

  return (
    <QueryCard
      title="Announcements"
      query={query}
      skeleton={<ListSkeleton />}
      action={
        <ShowFor roles={['ADMIN', 'HR']}>
          <button type="button" className="pill h-10 px-4" aria-expanded={writing} onClick={() => setWriting(!writing)}>
            {writing ? 'Close' : 'New'}
          </button>
        </ShowFor>
      }
    >
      {(news) => (
        <>
          {writing && <NewAnnouncementForm onSaved={() => setWriting(false)} />}
          {news.length === 0 && <p className="m-0 text-muted">No news yet.</p>}
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {(showAll ? news : news.slice(0, SHOWN)).map((item) => <AnnouncementRow key={item.id} item={item} />)}
          </ul>
          {news.length > SHOWN && (
            <button type="button" className="pill h-10 self-start px-4" onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Show less' : `Show all ${news.length}`}
            </button>
          )}
        </>
      )}
    </QueryCard>
  )
}

function AnnouncementRow({ item }: { item: Announcement }) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteAnnouncement(item.id),
    // After success AND failure: if someone else already deleted it, the row should disappear too
    onSettled: () => queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_KEY }),
  })
  return (
    <li className="card flex flex-col gap-1.5 p-[18px]">
      <span className="text-[17px] wrap-anywhere">{item.title}</span>
      <span className="whitespace-pre-line text-sm text-muted wrap-anywhere">{item.message}</span>
      <span className="text-[13px] text-muted">{relativeTime(item.createdAt)}</span>
      <ShowFor roles={['ADMIN', 'HR']}>
        <span className="mt-1.5">
          <ConfirmButton label="Delete" question="Delete for everyone?" confirmLabel="Yes, delete" disabled={mutation.isPending} onConfirm={() => mutation.mutate()} />
        </span>
      </ShowFor>
      {mutation.error && <p className="m-0 text-sm text-danger" role="alert">{errorMessage(mutation.error)}</p>}
    </li>
  )
}

function NewAnnouncementForm({ onSaved }: { onSaved: () => void }) {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const mutation = useMutation({
    mutationFn: () => createAnnouncement({ title, message }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_KEY })
      onSaved()
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    mutation.mutate()
  }

  return (
    <form className="flex flex-col gap-3.5" onSubmit={submit}>
      <TextField label="Title" value={title} required maxLength={150} onChange={setTitle} />
      <label className="flex flex-col gap-1.5 text-sm text-muted">
        Message
        <textarea
          className="field h-28 resize-y rounded-[20px] py-3"
          required
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      {/* trim: the backend refuses a text of only spaces */}
      <button type="submit" className="pill pill-acc" disabled={mutation.isPending || !title.trim() || !message.trim()}>
        {mutation.isPending ? 'Publishing…' : 'Publish'}
      </button>
      {mutation.error && <p className="m-0 text-danger" role="alert">{errorMessage(mutation.error)}</p>}
    </form>
  )
}
