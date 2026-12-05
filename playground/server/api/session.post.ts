import { defineBffHandler } from '#bff-guard'

export default defineBffHandler(() => ({ ok: true }), { access: 'public' })
