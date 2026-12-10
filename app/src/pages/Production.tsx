import { textField, contentField } from '@/components/site/InlineField'
import { useSiteValue } from '@/lib/site-fields'
import EditableText from '@/components/EditableText'
import { EditableBlock, EditableImage, LeadForm, PageHeader } from '@/components/site/ui'
import { useContent } from '@/lib/content'

export default function Production() {
  const field = useSiteValue()
  const { t, set, editing, get } = useContent()
  const metalProducts = get('production.metalProducts') as string[]

  return (
    <div>
      <PageHeader
        title={contentField('production.heading')}
        text={contentField('production.intro')}
        media={{ src: field('site.production.cover') }}
        action={{ to: '/contacts', label: textField('site.production.action') }}
      />

      <EditableBlock bid="pg-production-ri" noPad sizeControl={false} className="editorial-wrap editorial-section">
        <h2 className="editorial-title editorial-title--center">{textField('site.production.offerHeading')}</h2>
        <div className="editorial-production">
          <EditableImage path="production.riImage" src={t('production.riImage')} alt={t('production.riTitle')} className="editorial-production__image" />
          <div className="editorial-production__caption">
            <EditableText path={'production.riTitle'} as="h3" value={t('production.riTitle')} onChange={(value) => set('production.riTitle', value)} editing={editing} />
            <EditableText path={'production.riText'} as="p" value={t('production.riText')} onChange={(value) => set('production.riText', value)} editing={editing} multiline />
          </div>
        </div>
      </EditableBlock>

      <EditableBlock bid="pg-production-metal" noPad sizeControl={false} className="editorial-dark editorial-section">
        <div className="editorial-wrap">
          <EditableText path={'production.metalTitle'} as="h2" className="editorial-title" value={t('production.metalTitle')} onChange={(value) => set('production.metalTitle', value)} editing={editing} />
          <div className="editorial-production editorial-production--dark">
            <div className="editorial-production__caption">
              <EditableText path={'production.metalText'} as="p" value={t('production.metalText')} onChange={(value) => set('production.metalText', value)} editing={editing} multiline />
              <ul>
                {metalProducts.map((item, index) => (
                  <li key={index}><EditableText path={`production.metalProducts.${index}`} value={item} onChange={(value) => set(`production.metalProducts.${index}`, value)} editing={editing} /></li>
                ))}
              </ul>
            </div>
            <EditableImage path="production.metalImage" src={t('production.metalImage')} alt={t('production.metalTitle')} className="editorial-production__image" />
          </div>
        </div>
      </EditableBlock>

      <LeadForm compact />
    </div>
  )
}
