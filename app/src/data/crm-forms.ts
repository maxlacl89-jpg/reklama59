export const forms = {
  excursions: [119, 'n70siu', '345362b9b2dc7606d6e11da7f92d327a1b62b3694756672359f01c394056eb75'],
  smb: [207, '2cerro', '32fa61369d7cef1ab4e2b5d9de07268550ff5799a2de2f61f2f50c469d69858b'],
  prom: [121, '8vbsam', 'a5b058578e23fd45911c2bd51cf2343dbf4bda5a1a87e75f511778ab3cb72ebc'],
  retail: [127, 'dslky9', '0366170f276bd718f734d2a9b38ea85e83ea41a7d35a64704a6fb5e9a1aa5693'],
  gos: [125, '45qijy', '24939e0651a732f9ff06397b1aaeed6c24524062f3f5ccfea1dd8d925d873d83'],
  zastroy: [209, '1asylo', '7895332ab94aec0b54416bec3313b040a1066c745a45588cfc64f2b5621f5d88'],
  razmesh: [9, '1t1fjr', '7ec046c1743df23344b17b893551ff26b601fb68af0264b9fc3817013f929563'],
  transport: [13, '2s6wg5', 'e6efd05092a877e28ff20f5a29879dfb0fb94a4e39b8272501656417113dbb0d'],
} as const
export type FormId = keyof typeof forms

export function directionForm(slug: string) {
  return slug !== 'excursions' && Object.hasOwn(forms, slug) ? slug as FormId : undefined
}
