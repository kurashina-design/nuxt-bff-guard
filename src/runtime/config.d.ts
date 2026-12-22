declare module '#bff-guard-config' {
  export const verifyUser: import('../module').VerifyUser | undefined
  export const verifyVisitor: import('../module').VerifyVisitor | undefined
  export const settings: {
    access: 'user' | 'visitor'
    writeMethods: string[]
    dev: boolean
    verifyVisitor: boolean
  }
}
