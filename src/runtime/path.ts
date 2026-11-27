export function pathname(target: string) {
  return target.split(/[?#]/, 1)[0] || '/'
}

export function inspectPath(path: string) {
  const views = new Set<string>()
  let decoded = path
  // Decode one URL layer at a time, including encoded separators.
  while (true) {
    const segments = pathname(decoded).replaceAll('\\', '/').toLowerCase().split('/')
    const collapsed = '/' + segments.filter(Boolean).join('/')
    views.add(collapsed)
    const resolved: string[] = []
    for (const segment of segments) {
      if (segment === '..') resolved.pop()
      else if (segment && segment !== '.') resolved.push(segment)
    }
    views.add('/' + resolved.join('/'))
    const next = decoded.replace(/(?:%[\da-f]{2})+/gi, (encoded) => {
      try {
        return decodeURIComponent(encoded)
      } catch {
        return encoded.replace(/%([\da-f]{2})/gi, (escape, hex: string) =>
          Number.parseInt(hex, 16) < 128 ? String.fromCharCode(Number.parseInt(hex, 16)) : escape)
      }
    })
    if (next === decoded) return views
    decoded = next
  }
}

export function matches(path: string, prefix: string) {
  return path === prefix || path.startsWith(prefix + '/')
}
