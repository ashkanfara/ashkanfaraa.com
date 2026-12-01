export function getDiscoveryBookingUrl() {
  try {
    const url = new URL(process.env.DISCOVERY_BOOKING_URL ?? '')
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}
