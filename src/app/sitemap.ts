import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/en/enquiry-automation-melbourne', '/fa', '/consultation', '/course', '/en/consultation', '/en/course']
    .map(path => ({ url: new URL(path, 'https://www.ashkanfaraa.com').toString() }))
}
