import EditableText from '@/components/EditableText'
import { EditableBlock, EditableImage, LeadForm, PageHeader } from '@/components/site/ui'
import { useContent } from '@/lib/content'

export default function Production() {
  const { t, set, editing, get } = useContent()
  const metalProducts = get('production.metalProducts') as string[]

  return (
    <div>
      <PageHeader
        title={t('production.heading')}
        text={t('production.intro')}
        media={{ src: '/projects/krasnaya/2.jpg' }}
        action={{ to: '/contacts', label: 'Обсудить заказ' }}
      />

      <EditableBlock bid="pg-production-ri" noPad sizeControl={false} className="editorial-wrap editorial-section">
        <h2 className="editorial-title editorial-title--center">Что мы производим</h2>
        <div className="editorial-production">
          <EditableImage path="production.riImage" src={t('production.riImage')} alt={t('production.riTitle')} className="editorial-production__image" />
          <div className="editorial-production__caption">
            <EditableText as="h3" value={t('production.riTitle')} onChange={(value) => set('production.riTitle', value)} editing={editing} />
            <EditableText as="p" value={t('production.riText')} onChange={(value) => set('production.riText', value)} editing={editing} multiline />
          </div>
        </div>
      </EditableBlock>

      <EditableBlock bid="pg-production-metal" noPad sizeControl={false} className="editorial-dark editorial-section">
        <div className="editorial-wrap">
          <EditableText as="h2" className="editorial-title" value={t('production.metalTitle')} onChange={(value) => set('production.metalTitle', value)} editing={editing} />
          <div className="editorial-production editorial-production--dark">
            <div className="editorial-production__caption">
              <EditableText as="p" value={t('production.metalText')} onChange={(value) => set('production.metalText', value)} editing={editing} multiline />
              <ul>
                {metalProducts.map((item, index) => (
                  <li key={index}><EditableText value={item} onChange={(value) => set(`production.metalProducts.${index}`, value)} editing={editing} /></li>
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
