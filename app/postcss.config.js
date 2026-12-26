import tailwindcss from 'tailwindcss'
import autoprefixer from 'autoprefixer'

// Site animations and scroll effects use the same per-browser preference.
// Keep viewport/pointer conditions intact and leave the separate CRM document alone.
const siteMotion = {
  postcssPlugin: 'site-motion',
  Once(root) {
    const file = root.source?.input.file ?? ''
    if (!/[\\/]src[\\/]/.test(file) || file.includes('CrmWidget.css')) return
    root.walkAtRules('media', media => {
      const match = media.params.match(/(?:^| and )\(prefers-reduced-motion:\s*(reduce|no-preference)\)$/)
      if (!match) return
      const scope = match[1] === 'reduce'
        ? ':where(html[data-reduced-motion])'
        : ':where(html:not([data-reduced-motion]))'
      media.walkRules(rule => {
        if (rule.parent.name?.endsWith('keyframes')) return
        rule.selectors = rule.selectors.map(selector => scope + ' ' + selector)
      })
      const conditions = media.params.slice(0, match.index)
      if (conditions) media.params = conditions
      else media.replaceWith(...media.nodes)
    })
  },
}

export default {
  plugins: [siteMotion, tailwindcss(), autoprefixer()],
}
