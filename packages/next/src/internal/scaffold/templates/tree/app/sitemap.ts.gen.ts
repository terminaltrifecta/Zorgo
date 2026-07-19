import type { ScaffoldOptions } from "../../../types";


export default function generateSitemap(opts: ScaffoldOptions): string {
  const { projectUrl } = opts
  return `
import fs from 'fs'
import path from 'path'
import type { MetadataRoute } from 'next'
import { menuItemSlug } from '@zorgo/next/slugs'
import { menu } from '../lib/generated/menu'

const BASE_URL = '${projectUrl}'

function getStaticRoutes(dir: string, baseDir = dir): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  let routes: string[] = []

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      // skip route groups, private folders, api routes
      if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue
      if (entry.name.startsWith('(') || entry.name === 'api') {
        routes = routes.concat(getStaticRoutes(fullPath, baseDir))
        continue
      }
      if (entry.name.startsWith('[')) continue // dynamic segment, handle separately
      routes = routes.concat(getStaticRoutes(fullPath, baseDir))
    } else if (entry.name === 'page.tsx' || entry.name === 'page.ts') {
      const relative = path.relative(baseDir, dir).replace(/\\\\/g, '/')
      routes.push(relative === '' ? '/' : \`/\${relative}\`)
    }
  }
  return routes
}

// [slug] is a dynamic segment so getStaticRoutes skips it — the prebuilt
// menu (same data generateStaticParams uses) is the source of truth for
// which item pages actually exist.
function getMenuItemRoutes(): string[] {
  return menu.items.map(
    (item) => \`/menu/\${menuItemSlug(item.name, item.base_item_id)}\`,
  )
}

export default function sitemap(): MetadataRoute.Sitemap {
  const appDir = path.join(process.cwd(), 'app')
  const routes = [...getStaticRoutes(appDir), ...getMenuItemRoutes()]

  return routes.map((route) => ({
    url: \`\${BASE_URL}\${route}\`,
    lastModified: new Date(),
  }))
}
`
}

