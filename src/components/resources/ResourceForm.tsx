import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import type { CatalogOption } from '@/services/profileService'
import type { ResourceInput } from '@/services/resourceService'

interface ResourceFormProps {
  colleges: CatalogOption[]
  branches: CatalogOption[]
  semesters: CatalogOption[]
  subjects: CatalogOption[]
  submitting: boolean
  onSubmit: (input: ResourceInput) => Promise<void>
}

const FIELD_IDS = {
  title: 'resource-title',
  collegeId: 'resource-college',
  branchId: 'resource-branch',
  semesterId: 'resource-semester',
  subjectId: 'resource-subject',
  googleDriveUrl: 'resource-drive',
  coverImageUrl: 'resource-cover',
} as const

type ErrorKey = keyof typeof FIELD_IDS

function isDriveUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return (
      url.protocol === 'https:' &&
      (url.hostname === 'drive.google.com' || url.hostname === 'docs.google.com')
    )
  } catch {
    return false
  }
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export function ResourceForm({
  colleges,
  branches,
  semesters,
  subjects,
  submitting,
  onSubmit,
}: ResourceFormProps) {
  const [values, setValues] = useState<ResourceInput>({
    title: '',
    description: '',
    resourceType: 'notes',
    collegeId: '',
    branchId: '',
    semesterId: '',
    subjectId: '',
    googleDriveUrl: '',
    coverImageUrl: '',
  })
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const filteredBranches = useMemo(
    () => branches.filter((branch) => !values.collegeId || branch.college_id === values.collegeId),
    [branches, values.collegeId],
  )
  const filteredSubjects = useMemo(
    () =>
      subjects.filter(
        (subject) =>
          (!values.collegeId || subject.college_id === values.collegeId) &&
          (!values.branchId || subject.branch_id === values.branchId) &&
          (!values.semesterId || subject.semester_id === values.semesterId),
      ),
    [subjects, values.branchId, values.collegeId, values.semesterId],
  )

  const academicChosen = Boolean(values.collegeId && values.branchId && values.semesterId)
  const subjectRequired = academicChosen && filteredSubjects.length > 0

  /**
   * Changing a parent field invalidates its children, so a resource can never
   * be filed under a branch that belongs to another college.
   */
  function update(key: keyof ResourceInput, value: string) {
    setValues((current) => {
      const next = { ...current, [key]: value }
      if (key === 'collegeId') {
        next.branchId = ''
        next.subjectId = ''
      }
      if (key === 'branchId' || key === 'semesterId') next.subjectId = ''
      return next
    })
    setErrors((current) => {
      if (!(key in current)) return current
      const next = { ...current }
      delete next[key as ErrorKey]
      return next
    })
    setFormError(null)
  }

  function validate(): Partial<Record<ErrorKey, string>> {
    const next: Partial<Record<ErrorKey, string>> = {}
    if (values.title.trim().length < 3) {
      next.title = 'Give the resource a title of at least 3 characters.'
    }
    if (!values.collegeId) next.collegeId = 'Choose the college this resource belongs to.'
    if (!values.branchId) next.branchId = 'Choose the branch.'
    if (!values.semesterId) next.semesterId = 'Choose the semester.'
    if (subjectRequired && !values.subjectId) {
      next.subjectId = 'Choose the subject, or leave it blank only if it is missing from the list.'
    }
    if (!values.googleDriveUrl.trim()) {
      next.googleDriveUrl = 'Paste the Google Drive or Docs link.'
    } else if (!isDriveUrl(values.googleDriveUrl.trim())) {
      next.googleDriveUrl = 'Only drive.google.com or docs.google.com links are accepted.'
    }
    if (values.coverImageUrl?.trim() && !isHttpsUrl(values.coverImageUrl.trim())) {
      next.coverImageUrl = 'The cover image must be a full https:// link.'
    }
    return next
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const nextErrors = validate()
    setErrors(nextErrors)
    const firstError = (Object.keys(FIELD_IDS) as ErrorKey[]).find((key) => nextErrors[key])
    if (firstError) {
      // Send focus to the field that needs attention instead of leaving the
      // message at the bottom of a long form.
      document.getElementById(FIELD_IDS[firstError])?.focus()
      return
    }

    try {
      await onSubmit(values)
    } catch (submitError) {
      setFormError(
        submitError instanceof Error ? submitError.message : 'Unable to submit resource.',
      )
    }
  }

  const subjectHint = !academicChosen
    ? 'Choose a college, branch and semester to see its subjects.'
    : filteredSubjects.length === 0
      ? 'No subjects are listed for this combination yet. You can still submit — the admin will file it under the right subject.'
      : 'Pick the subject this resource covers.'

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="grid gap-5">
      <Input
        id={FIELD_IDS.title}
        label="Resource title"
        value={values.title}
        onChange={(event) => update('title', event.target.value)}
        placeholder="e.g. Operating Systems — Unit 3 notes"
        aria-required="true"
        error={errors.title}
      />

      <Textarea
        id="resource-description"
        label="Description"
        value={values.description}
        onChange={(event) => update('description', event.target.value)}
        placeholder="What does this cover, and what makes it useful?"
        rows={4}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          id="resource-type"
          label="Resource type"
          value={values.resourceType}
          onChange={(value) => update('resourceType', value)}
          options={resourceTypes}
          disabled={submitting}
        />

        <Select
          id={FIELD_IDS.collegeId}
          label="College"
          value={values.collegeId}
          onChange={(value) => update('collegeId', value)}
          options={colleges.map((item) => ({ value: item.id, label: item.name ?? '' }))}
          placeholder="Select college"
          disabled={submitting}
          error={errors.collegeId}
        />

        <Select
          id={FIELD_IDS.branchId}
          label="Branch"
          value={values.branchId}
          onChange={(value) => update('branchId', value)}
          options={filteredBranches.map((item) => ({ value: item.id, label: item.name ?? '' }))}
          placeholder={values.collegeId ? 'Select branch' : 'Select a college first'}
          disabled={submitting || !values.collegeId}
          error={errors.branchId}
        />

        <Select
          id={FIELD_IDS.semesterId}
          label="Semester"
          value={values.semesterId}
          onChange={(value) => update('semesterId', value)}
          options={semesters.map((item) => ({ value: item.id, label: item.label ?? '' }))}
          placeholder="Select semester"
          disabled={submitting}
          error={errors.semesterId}
        />

        <Select
          id={FIELD_IDS.subjectId}
          label={subjectRequired ? 'Subject' : 'Subject (optional)'}
          value={values.subjectId}
          onChange={(value) => update('subjectId', value)}
          options={filteredSubjects.map((item) => ({ value: item.id, label: item.name ?? '' }))}
          placeholder={
            !academicChosen
              ? 'Choose the academic fields first'
              : filteredSubjects.length === 0
                ? 'No subjects listed yet'
                : 'Select subject'
          }
          disabled={submitting || !academicChosen}
          error={errors.subjectId}
          hint={subjectHint}
        />
      </div>

      <Input
        id={FIELD_IDS.googleDriveUrl}
        label="Google Drive or Docs link"
        type="url"
        placeholder="https://drive.google.com/..."
        value={values.googleDriveUrl}
        onChange={(event) => update('googleDriveUrl', event.target.value)}
        hint="Set sharing to anyone with the link before submitting."
        aria-required="true"
        error={errors.googleDriveUrl}
      />

      <Input
        id={FIELD_IDS.coverImageUrl}
        label="Cover image URL (optional)"
        type="url"
        placeholder="https://..."
        value={values.coverImageUrl}
        onChange={(event) => update('coverImageUrl', event.target.value)}
        error={errors.coverImageUrl}
      />

      {formError && (
        <p
          role="alert"
          className="rounded-control border border-sky/30 bg-sky-wash px-4 py-3 text-sm text-paper"
        >
          {formError}
        </p>
      )}

      <Button type="submit" disabled={submitting}>
        {submitting ? 'Submitting…' : 'Submit for review'}
      </Button>
    </form>
  )
}

const resourceTypes = [
  { value: 'notes', label: 'Notes' },
  { value: 'books', label: 'Books' },
  { value: 'assignments', label: 'Assignments' },
  { value: 'previous-year-papers', label: 'Previous Year Papers' },
  { value: 'question-banks', label: 'Question Banks' },
  { value: 'lab-manuals', label: 'Lab Manuals' },
  { value: 'ppts', label: 'PPTs' },
  { value: 'important-questions', label: 'Important Questions' },
  { value: 'study-material', label: 'Study Material' },
  { value: 'other', label: 'Other' },
]
