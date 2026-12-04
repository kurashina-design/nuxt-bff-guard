import { readFile } from 'node:fs/promises'
import { relative } from 'node:path'
import { globby } from 'globby'
import ts from 'typescript'

export const guardImport = '#bff-guard'
const routeExtension = /\.(?:js|mjs|cjs|ts|mts|cts|tsx|jsx)$/

export async function auditRoutes(
  serverDirs: string[],
  routePatterns: string[],
  ignore: string[],
  rootDir: string,
) {
  const patterns = routePatterns.map(pattern => pattern.slice('server/'.length))
  const groups = await Promise.all(serverDirs.map(cwd => globby(patterns, {
    cwd,
    absolute: true,
    dot: true,
    ignore,
  })))
  const files = [...new Set(groups.flat())].filter(file => routeExtension.test(file))
  const unguarded = await Promise.all(files.sort().map(async file => {
    const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest)
    return hasGuardedDefaultExport(source) ? undefined : relative(rootDir, file)
  }))
  const failures = unguarded.filter(file => file !== undefined)
  if (failures.length) {
    throw new Error([
      '[bffGuard] Route coverage check failed. Import defineBffHandler from #bff-guard and call it in the default export:',
      ...failures.map(file => '  - ' + file),
    ].join('\n'))
  }
}

function hasGuardedDefaultExport(source: ts.SourceFile) {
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

  return source.statements.some(statement =>
    ts.isExportAssignment(statement) && !statement.isExportEquals
    && ts.isCallExpression(statement.expression)
    && ts.isIdentifier(statement.expression.expression)
    && bindings.has(statement.expression.expression.text)
    && statement.expression.arguments.length > 0)
}
