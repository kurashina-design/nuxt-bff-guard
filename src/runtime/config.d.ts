declare module '#bff-guard-config' {
  export const verifyUser: import('../module').VerifyUser | undefined
  export const settings: {
    apiPrefix: string
    publicPaths: string[]
    writeMethods: string[]
    internalEnabled: boolean
    headerName: string
    internalOnlyPaths: string[]
    markFetch: 'auto' | 'explicit'
    dev: boolean
  }
}
