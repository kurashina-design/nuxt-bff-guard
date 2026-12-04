declare module '#bff-guard-config' {
  export const verifyUser: import('../module').VerifyUser | undefined
  export const settings: {
    writeMethods: string[]
    dev: boolean
  }
}
