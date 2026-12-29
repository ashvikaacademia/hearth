// The "What should we call it?" box that appears under a role picker when Other is chosen.

import { MAX_ROLE_NAME_LENGTH } from '../members.ts'

export function RoleNameField({ id, value, onChange }: { id: string; value: string; onChange: (text: string) => void }) {
  return (
    <>
      <label htmlFor={id}>What should we call it? (optional)</label>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={MAX_ROLE_NAME_LENGTH}
        placeholder="e.g. Aunt, Coach, Nanny"
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
      />
    </>
  )
}
