/** Trim; se è stato incollato l'intero tag `<meta ...>`, ne estrae il valore di `content`. */
export const normalizeVerificationCode = (value: string): string => {
  const trimmed = value.trim()

  if (/^<meta\b/i.test(trimmed)) {
    const content = /\scontent\s*=\s*(["'])(.*?)\1/i.exec(trimmed)
    return content ? content[2].trim() : trimmed
  }

  return trimmed
}
