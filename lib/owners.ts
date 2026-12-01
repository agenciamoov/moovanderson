export const OWNER_OPTIONS = ['Edna', 'Guilherme', 'Cathiele'] as const

const OWNER_ALIASES: Record<string, string> = {
  edna: 'Edna',
  guilherme: 'Guilherme',
  gp: 'Guilherme',
  cathiele: 'Cathiele',
  cr: 'Cathiele',
}

export function parseOwners(owner?: string): string[] {
  if (!owner) return []
  const names = owner
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => OWNER_ALIASES[name.toLowerCase()] ?? name)
  return Array.from(new Set(names))
}

export function serializeOwners(owners: string[]): string {
  return owners.join(', ')
}

export function hasOwner(owner: string | undefined, name: string): boolean {
  return parseOwners(owner).includes(name)
}
