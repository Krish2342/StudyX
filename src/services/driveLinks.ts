/**
 * Google Drive share links open a *preview page*, not a file. These helpers
 * turn a share link into the URL that actually returns the bytes, so a student
 * gets a real download instead of another tab to click through.
 *
 * URL shapes handled:
 *   https://drive.google.com/file/d/<id>/view?usp=drivelink
 *   https://drive.google.com/open?id=<id>
 *   https://drive.google.com/uc?id=<id>&export=download
 *   https://docs.google.com/file/d/<id>/view
 *   https://docs.google.com/document/d/<id>/edit
 *   https://docs.google.com/spreadsheets/d/<id>/edit
 *   https://docs.google.com/presentation/d/<id>/edit
 *   https://drive.google.com/drive/folders/<id>   → no single-file download
 *
 * Anything else returns `downloadUrl: null` so the UI can hide the button
 * instead of offering a control that cannot work.
 */

export type DriveLinkKind =
  | 'file'
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'folder'
  | 'unknown'

export interface DriveLink {
  kind: DriveLinkKind
  /** Direct-download URL, or null when Google cannot serve the item as one file. */
  downloadUrl: string | null
  /** Extension the browser will receive, used for an honest button tooltip. */
  format: string | null
}

const ID_PATTERN = '[-a-zA-Z0-9_]{10,}'

/** Docs editors export to an Office format; there is no "original file" to send. */
const DOC_EXPORTS = {
  document: { path: 'document', format: 'docx' },
  spreadsheet: { path: 'spreadsheets', format: 'xlsx' },
  presentation: { path: 'presentation', format: 'pptx' },
} as const

const UNSUPPORTED: DriveLink = { kind: 'unknown', downloadUrl: null, format: null }

export function parseDriveLink(raw: string | null | undefined): DriveLink {
  if (!raw) return UNSUPPORTED

  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return UNSUPPORTED
  }

  if (url.protocol !== 'https:') return UNSUPPORTED

  const host = url.hostname.toLowerCase()
  if (host !== 'drive.google.com' && host !== 'docs.google.com') return UNSUPPORTED

  const path = url.pathname

  // A folder holds many files, so Google cannot hand back one download.
  if (path.includes('/folders/')) return { kind: 'folder', downloadUrl: null, format: null }

  const pathId = path.match(new RegExp(`/d/(${ID_PATTERN})`))?.[1]
  const queryId = url.searchParams.get('id')
  const fileId = pathId ?? (queryId && new RegExp(`^${ID_PATTERN}$`).test(queryId) ? queryId : undefined)

  if (host === 'docs.google.com') {
    for (const kind of Object.keys(DOC_EXPORTS) as Array<keyof typeof DOC_EXPORTS>) {
      const exportSpec = DOC_EXPORTS[kind]
      if (fileId && path.startsWith(`/${exportSpec.path}/`)) {
        return {
          kind,
          format: exportSpec.format,
          downloadUrl: `https://docs.google.com/${exportSpec.path}/d/${fileId}/export?format=${exportSpec.format}`,
        }
      }
    }
  }

  if (fileId) {
    return {
      kind: 'file',
      format: null,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
    }
  }

  return UNSUPPORTED
}
