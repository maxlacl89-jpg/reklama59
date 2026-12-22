import { DEFAULT_CONTENT, DIRECTIONS, PROJECTS, type Direction } from '@/data/content'
import { portfolioKey, studioServices, type StudioService } from '@/data/studio'
import { textAt, type CmsContent } from './site-cms'

type DirectionSlider = Pick<Direction, 'slug' | 'projectSlugs'>
export type SliderSource = StudioService | DirectionSlider | 'company' | 'home'

// The overview and the studio landing page have their own selections, separate
// from both the animated studio gallery and the sliders on individual services.
export const directionSliders = new Map<string, DirectionSlider>(
  DIRECTIONS.map(direction => ['direction-' + direction.slug, direction]),
)
directionSliders.set('directions', { slug: 'catalog', projectSlugs: [] })

export function isDirectionSlider(slider: SliderSource): slider is DirectionSlider {
  return typeof slider !== 'string' && 'projectSlugs' in slider
}

function sliderPrefix(slider: SliderSource) {
  if (slider === 'home') return 'site.home.featured.'
  if (slider === 'company') return 'site.company.slider.'
  if (isDirectionSlider(slider)) return 'site.direction.' + slider.slug + '.slider.'
  return slider.prefix + 'portfolio.'
}

export const sliderOrderKey = (slider: SliderSource) => slider === 'home' ? 'site.home.featured' : sliderPrefix(slider) + 'order'

export const originalCompanyPhotos = new Map([
  ['sibur', '/projects/sibur/2.jpg'],
  ['ohara', '/projects/ohara/1.jpg'],
  ['krasnaya', '/projects/krasnaya/1.jpg'],
  ['may9', '/projects/may9/1.jpg'],
])
const examples = studioServices.flatMap(service => service.portfolio)

// Preserve the original published keys. Slide edits stay with the same project
// within each slider even when it is moved, removed and later added again.
export function sliderCatalog(slider: SliderSource) {
  const service = typeof slider !== 'string' && !isDirectionSlider(slider) ? slider : undefined
  const base = sliderPrefix(slider)
  return PROJECTS.map(project => {
    const slug = project.slug
    const index = service?.portfolio.findIndex(item => item.slug === slug) ?? -1
    const prefix = service && index >= 0 ? portfolioKey(service, index)
      : base + (service ? 'project-' : '') + slug + '.'
    const titleKey = slider === 'home' ? 'site.content.projects.' + slug + '.title'
      : slider === 'company' ? 'site.company.slide.' + slug : prefix + 'title'
    const photoKey = slider === 'company' && slug === 'sibur' ? 'site.company.cover' : prefix + 'photo'
    return { project, prefix, titleKey, photoKey, videoKey: prefix + 'video', example: examples.find(item => item.slug === slug) }
  })
}

export type ProjectSlide = ReturnType<typeof sliderCatalog>[number]

function defaultOrder(slider: SliderSource) {
  if (slider === 'home') return DEFAULT_CONTENT.home.featured
  if (slider === 'company') return [...originalCompanyPhotos.keys()]
  if (!isDirectionSlider(slider)) return slider.portfolio.map(item => item.slug)
  // The former direction cards were shown in catalog order.
  return PROJECTS.filter(project => slider.projectSlugs.includes(project.slug)).map(project => project.slug)
}

export function sliderItems(slider: SliderSource, content: CmsContent) {
  // An absent setting keeps the original slides. An empty setting hides the slider.
  const order = textAt(content, sliderOrderKey(slider), defaultOrder(slider).join(','))
  const catalog = new Map(sliderCatalog(slider).map(item => [item.project.slug, item]))
  return [...new Set(order.split(','))].flatMap(slug => {
    const item = catalog.get(slug)
    return item ? [item] : []
  })
}
