import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  hint?: string
  error?: string
  disabled?: boolean
  /** Hides the visible label but keeps it for screen readers. */
  hideLabel?: boolean
  className?: string
  id?: string
}

interface PanelPosition {
  top?: number
  bottom?: number
  left: number
  width: number
}

/**
 * The one dropdown in the system.
 *
 * A native <select> cannot be styled on Windows: the popup is drawn by the OS
 * as a white rectangle that ignores the dark theme. This is a real listbox
 * instead — portalled to <body> so a card's `overflow-hidden` cannot clip it,
 * with full keyboard support and the same field styling as <Input>.
 */
export function Select({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  hint,
  error,
  disabled = false,
  hideLabel = false,
  className = '',
  id,
}: SelectProps) {
  const generatedId = useId()
  const triggerId = id ?? `select-${generatedId}`
  const listId = `${triggerId}-listbox`
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [position, setPosition] = useState<PanelPosition | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const selectedIndex = options.findIndex((option) => option.value === value)
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null

  function measure() {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const width = rect.width
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < 260 && rect.top > spaceBelow
    setPosition(
      openUp
        ? { bottom: window.innerHeight - rect.top + 6, left: rect.left, width }
        : { top: rect.bottom + 6, left: rect.left, width },
    )
  }

  function openAt(index: number) {
    measure()
    setActiveIndex(Math.max(0, index))
    setOpen(true)
  }

  function close(focusTrigger = true) {
    setOpen(false)
    if (focusTrigger) triggerRef.current?.focus()
  }

  function choose(option: SelectOption) {
    if (option.disabled) return
    onChange(option.value)
    close()
  }

  // Keep the panel glued to the trigger while the page moves.
  useEffect(() => {
    if (!open) return
    const update = () => measure()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [open])

  // Close when the click lands outside both the trigger and the panel.
  useEffect(() => {
    if (!open) return
    function onDocDown(event: MouseEvent) {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onDocDown)
    return () => document.removeEventListener('mousedown', onDocDown)
  }, [open])

  // Keep the highlighted row visible.
  useEffect(() => {
    if (!open) return
    const node = panelRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
    node?.scrollIntoView({ block: 'nearest' })
  }, [open, activeIndex])

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      close()
      return
    }
    if (event.key === 'Tab' && open) {
      setOpen(false)
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openAt(selectedIndex >= 0 ? selectedIndex : 0)
        return
      }
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((index) => (options.length ? (index + step + options.length) % options.length : 0))
      return
    }
    if (event.key === 'Home' && open) {
      event.preventDefault()
      setActiveIndex(0)
      return
    }
    if (event.key === 'End' && open) {
      event.preventDefault()
      setActiveIndex(Math.max(0, options.length - 1))
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!open) {
        openAt(selectedIndex >= 0 ? selectedIndex : 0)
        return
      }
      const option = options[activeIndex]
      if (option) choose(option)
    }
  }

  const describedBy = error ? `${triggerId}-error` : hint ? `${triggerId}-hint` : undefined

  return (
    <div className={['flex w-full min-w-0 flex-col gap-1.5', className].join(' ')}>
      <label htmlFor={triggerId} className={hideLabel ? 'sr-only' : 'text-sm font-medium text-paper'}>
        {label}
      </label>

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        aria-activedescendant={open ? `${listId}-option-${activeIndex}` : undefined}
        aria-describedby={describedBy}
        aria-invalid={Boolean(error)}
        disabled={disabled}
        onClick={() => (open ? close(false) : openAt(selectedIndex >= 0 ? selectedIndex : 0))}
        onKeyDown={onKeyDown}
        className={[
          'flex h-11 w-full items-center justify-between gap-2 rounded-control border px-3.5 text-left text-sm',
          'transition-[border-color,background-color,box-shadow] duration-150',
          'focus:border-sky/70 focus:bg-white/6 focus:shadow-[0_0_0_3px_rgba(141,185,240,0.16)] focus:outline-none',
          'disabled:cursor-not-allowed disabled:opacity-50',
          error ? 'border-sky/70 bg-white/4' : 'border-white/12 bg-white/4',
          open ? 'border-sky/60' : '',
        ].join(' ')}
      >
        <span className={['truncate', selected ? 'text-paper' : 'text-paper-faint'].join(' ')}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={[
            'size-4 shrink-0 text-paper-faint transition-transform duration-150',
            open ? 'rotate-180' : '',
          ].join(' ')}
          aria-hidden="true"
        />
      </button>

      {error ? (
        <span id={`${triggerId}-error`} className="text-xs text-sky" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span id={`${triggerId}-hint`} className="text-xs text-paper-faint">
          {hint}
        </span>
      ) : null}

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && position && (
              <motion.div
                ref={panelRef}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  position: 'fixed',
                  top: position.top,
                  bottom: position.bottom,
                  left: position.left,
                  width: Math.max(position.width, 180),
                  zIndex: 90,
                }}
              >
                <ul
                  id={listId}
                  role="listbox"
                  aria-label={label}
                  className="max-h-72 overflow-y-auto rounded-xl border border-white/12 bg-ink-raised-2 p-1 shadow-[0_2px_4px_rgba(0,0,0,0.45),0_24px_60px_rgba(0,0,0,0.6)]"
                  onMouseDown={(event) => event.preventDefault()}
                >
                  {options.length === 0 && (
                    <li className="px-3 py-3 text-sm text-paper-faint">No options available yet.</li>
                  )}
                  {options.map((option, index) => {
                    const isSelected = option.value === value
                    const isActive = index === activeIndex
                    return (
                      <li key={option.value || option.label}>
                        <button
                          type="button"
                          id={`${listId}-option-${index}`}
                          data-index={index}
                          role="option"
                          aria-selected={isSelected}
                          disabled={option.disabled}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => choose(option)}
                          className={[
                            'flex h-10 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm',
                            'transition-colors duration-100',
                            option.disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer',
                            isActive ? 'bg-white/[0.07]' : '',
                            isSelected ? 'text-sky' : 'text-paper',
                          ].join(' ')}
                        >
                          <span className="truncate">{option.label}</span>
                          {isSelected && <Check className="size-4 shrink-0" aria-hidden="true" />}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  )
}
