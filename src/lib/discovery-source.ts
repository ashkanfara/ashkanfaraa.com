export const discoverySources = ['instagram', 'linkedin', 'google_ads', 'google_organic', 'direct_or_unknown'] as const
export type DiscoverySource = typeof discoverySources[number]

export function isDiscoverySource(value: unknown): value is DiscoverySource {
  return discoverySources.some(source => source === value)
}

export function detectDiscoverySource(params: URLSearchParams, referrer: string): DiscoverySource | undefined {
  const source = params.get('utm_source')?.toLowerCase()
  const medium = params.get('utm_medium')?.toLowerCase()
  if (source === 'instagram' || source === 'linkedin') return source
  if (params.has('gclid') || (source === 'google' && ['cpc', 'ppc', 'paid_search'].includes(medium ?? ''))) return 'google_ads'
  if (source === 'google' && medium === 'organic') return 'google_organic'
  const host = referrer ? new URL(referrer).hostname : ''
  if (host === 'instagram.com' || host.endsWith('.instagram.com')) return 'instagram'
  if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) return 'linkedin'
  if (/^(?:www\.)?google\.(?:com(?:\.au)?|co\.nz|co\.uk)$/.test(host)) return 'google_organic'
}
