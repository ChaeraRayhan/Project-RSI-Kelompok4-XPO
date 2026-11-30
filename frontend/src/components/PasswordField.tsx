import { useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { TextField } from './TextField'

interface PasswordFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  icon?: string
  placeholder?: string
  required?: boolean
  error?: string
  autoComplete?: 'new-password' | 'current-password'
  maxLength?: number
  hint?: ReactNode
}

/** Input password dengan tombol tampilkan/sembunyikan. */
export function PasswordField({ icon = 'lock', ...props }: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false)

  return (
    <TextField
      {...props}
      icon={icon}
      type={isVisible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setIsVisible((visible) => !visible)}
          aria-label={isVisible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          aria-pressed={isVisible}
          className="absolute right-3 flex text-outline transition-colors hover:text-on-surface"
        >
          <Icon name={isVisible ? 'visibility_off' : 'visibility'} className="text-[20px]" />
        </button>
      }
    />
  )
}
