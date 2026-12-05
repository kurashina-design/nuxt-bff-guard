import { defineBffHandler } from '#bff-guard'

// A route for visitors without accounts: only fetches from this site's own pages pass.
export default defineBffHandler(() => ({ sent: true }), { access: 'visitor' })
