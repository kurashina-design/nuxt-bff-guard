import { readFile } from 'node:fs/promises'
import { relative } from 'node:path'
import { globby } from 'globby'
import ts from 'typescript'

export const guardImport = '#bff-guard'
const routeExtension = /\.(?:js|mjs|cjs|ts|mts|cts|tsx|jsx)$/
const serverScriptExtension = /\.(?:js|mjs|cjs|ts|mts|cts)$/

export interface InternalFetchLocation {
  file: string
  line: number
}

export async function auditRoutes(
  serverDirs: string[],
  routePatterns: string[],
  ignore: string[],
  rootDir: string,
  requireExplicitAccess = false,
) {
  const result = await inspectRoutes(serverDirs, routePatterns, ignore, rootDir)
  const failures = routeAuditFailures(result, requireExplicitAccess)
  if (failures.length) throw new Error('[bffGuard] Route coverage check failed.\n' + failures.join('\n'))
  return result.routes
}

export async function inspectRoutes(
  serverDirs: string[],
  routePatterns: string[],
  ignore: string[],
  rootDir: string,
) {
  const patterns = routePatterns.map(pattern => pattern.slice('server/'.length))
  const groups = await Promise.all(patterns.map(async pattern => (await Promise.all(serverDirs.map(cwd => globby(pattern, {
    cwd,
    absolute: true,
    dot: true,
    ignore,
  })))).flat().filter(file => routeExtension.test(file))))
  const files = [...new Set(groups.flat())]
  const results = await Promise.all(files.sort().map(async file => {
    const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest)
    return { file: relative(rootDir, file), ...inspectDefaultExport(source) }
  }))
  const unguarded = results.filter(result => !result.guarded).map(result => result.file)
  return {
    routes: results.map(({ file, access }) => ({ file, access })),
    unguarded,
    unmatchedPatterns: routePatterns.filter((_, index) => groups[index]?.length === 0),
  }
}

export function routeAuditFailures({ routes, unguarded }: Awaited<ReturnType<typeof inspectRoutes>>, requireExplicitAccess: boolean) {
  const implicitAccess = requireExplicitAccess
    ? routes.filter(result => result.access === 'default' || result.access === 'unknown').map(result => result.file)
    : []
  const messages: string[] = []
  if (unguarded.length) messages.push(
    'Import defineBffHandler from #bff-guard and call it in the default export:',
    ...unguarded.map(file => '  - ' + file),
  )
  if (implicitAccess.length) messages.push(
    "Set access to 'user', 'visitor', or 'public' with an object literal in each defineBffHandler call:",
    ...implicitAccess.map(file => '  - ' + file),
  )
  return messages
}

// Match Nitro 2's method and environment suffix order.
const routeSuffix = /(?:\.(?<method>connect|delete|get|head|options|patch|post|put|trace))?(?:\.(?:dev|prod|prerender))?$/

export function publicWriteRoutes(routes: readonly { file: string, access: RouteAccess }[], writeMethods: readonly string[]) {
  const methods = new Set(writeMethods.map(method => method.toUpperCase()))
  const files: string[] = []
  for (const { file, access } of routes) {
    if (access !== 'public') continue
    const method = routeSuffix.exec(file.replace(routeExtension, ''))?.groups?.method
    if (!method) files.push(file + ' (any method)')
    else if (methods.has(method.toUpperCase())) files.push(file)
  }
  return files
}

export async function findInternalApiFetches(
  serverDirs: string[],
  ignore: string[],
  rootDir: string,
): Promise<InternalFetchLocation[]> {
  const groups = await Promise.all(serverDirs.map(cwd => globby('**/*', {
    cwd,
    absolute: true,
    dot: true,
    ignore,
  })))
  const files = [...new Set(groups.flat())].filter(file => serverScriptExtension.test(file))
  const locations = await Promise.all(files.sort().map(async file => {
    const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest)
    const found: InternalFetchLocation[] = []
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && isFetchCallee(node.expression)
        && startsWithApiPath(unwrap(node.arguments[0]))) {
        found.push({
          file: relative(rootDir, file),
          line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
        })
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
    return found
  }))
  return locations.flat()
}

function inspectDefaultExport(source: ts.SourceFile) {
  const bindings = new Set<string>()
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)
      || statement.moduleSpecifier.text !== guardImport || statement.importClause?.isTypeOnly) continue
    const named = statement.importClause?.namedBindings
    if (named && ts.isNamedImports(named)) {
      for (const specifier of named.elements) {
        if (!specifier.isTypeOnly && (specifier.propertyName ?? specifier.name).text === 'defineBffHandler') {
          bindings.add(specifier.name.text)
        }
      }
    }
  }

  const call = source.statements.find(statement =>
    ts.isExportAssignment(statement) && !statement.isExportEquals
    && ts.isCallExpression(statement.expression)
    && ts.isIdentifier(statement.expression.expression)
    && bindings.has(statement.expression.expression.text)
    && statement.expression.arguments.length > 0)
  if (!call || !ts.isExportAssignment(call) || !ts.isCallExpression(call.expression)) {
    return { guarded: false, access: 'unknown' as const }
  }
  const args = call.expression.arguments
  const access = args.slice(0, 2).some(ts.isSpreadElement) ? 'unknown' : readAccess(unwrap(args[1]))
  return { guarded: true, access }
}

type RouteAccess = 'user' | 'visitor' | 'public' | 'default' | 'unknown'

// The last member that can set access decides the value at runtime, so a
// spread, a computed key or another access property after the literal
// overrides it.
function readAccess(options: ts.Expression | undefined): RouteAccess {
  if (!options) return 'default'
  if (!ts.isObjectLiteralExpression(options)) return 'unknown'
  let access: RouteAccess = 'default'
  for (const property of options.properties) {
    const name = property.name ? propertyName(property.name) : undefined
    if (ts.isSpreadAssignment(property) || (property.name && name === undefined)) {
      access = 'unknown'
    } else if (name === 'access') {
      const value = ts.isPropertyAssignment(property) ? unwrap(property.initializer) : undefined
      const mode = value && (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value))
        ? value.text
        : undefined
      access = mode === 'user' || mode === 'visitor' || mode === 'public' ? mode : 'unknown'
    }
  }
  return access
}

function propertyName(name: ts.PropertyName) {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)
    || ts.isNoSubstitutionTemplateLiteral(name) || ts.isPrivateIdentifier(name)) return name.text
  if (ts.isComputedPropertyName(name)) {
    const expression = unwrap(name.expression)
    if (expression && (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)
      || ts.isNumericLiteral(expression))) return expression.text
  }
  return undefined
}

function unwrap(expression: ts.Expression | undefined) {
  while (expression && (ts.isParenthesizedExpression(expression) || ts.isAsExpression(expression)
    || ts.isSatisfiesExpression(expression) || ts.isTypeAssertionExpression(expression))) {
    expression = expression.expression
  }
  return expression
}

function isFetchCallee(expression: ts.LeftHandSideExpression) {
  return (ts.isIdentifier(expression) && expression.text === '$fetch')
    || (ts.isPropertyAccessExpression(expression)
      && (expression.name.text === '$fetch' || expression.name.text === 'fetch'))
}

function startsWithApiPath(expression: ts.Expression | undefined) {
  let prefix: string | undefined
  if (!expression) return false
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) prefix = expression.text
  else if (ts.isTemplateExpression(expression)) prefix = expression.head.text
  return prefix !== undefined && /^\/api(?:[/?#]|$)/.test(prefix)
}
