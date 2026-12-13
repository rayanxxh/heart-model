// Positions in the shared 1122 × 1402 artwork. The optional third coordinate is depth.
function rows(text) {
  return text
    .trim()
    .split('\n')
    .map((line) => {
      const [name, position, description, keywords = ''] = line.split('|')
      const [x, y, z = 0] = position.split(' ').map(Number)
      return [name, x, y, z, description, keywords]
    })
}

export function buildAtlas(surface, section) {
  return [
    [
      'Surface',
      'model',
      [
        ...surface,
        ...rows(`
Apex|474 1310 105|The tip of the left ventricle points down and toward the left. You can sometimes feel it move against the chest during a beat.
Right auricle|357 514 251|This muscular pouch projects from the right atrium and overlaps the root of the ascending aorta.|right atrial appendage
Left auricle|793 562 190|The left atrial appendage curls around the pulmonary trunk. Slow flow here during atrial fibrillation can allow clots to form.
Ascending aorta|559 370 89|The first upward segment of the aorta carries blood from the aortic root to the arch.
Aortic arch|707 209 54|This curved segment gives off three major branches in the usual arrangement and continues into the descending aorta.
Brachiocephalic trunk|585 117 44|The first branch of the arch typically divides into the right common carotid and right subclavian arteries.|innominate artery
Left common carotid artery|692 67 37|This branch of the arch travels up the left side of the neck to supply the head and brain.
Left subclavian artery|775 94 15|The third usual arch branch carries blood toward the left arm and gives rise to the left vertebral artery.
Left pulmonary artery|924 395 132|This branch of the pulmonary trunk passes under the aortic arch and carries oxygen-poor blood to the left lung.
Coronary sulcus|327 614 273|The groove between atria and ventricles provides a path for coronary vessels around the heart.|atrioventricular groove AV groove
Anterior interventricular sulcus|576 977 278|This groove marks the boundary between the ventricles on the front of the heart. An artery and vein travel along it.
Acute margin|195 882 122|The thin right ventricular edge separates the front surface from the surface resting on the diaphragm.|right margin
Obtuse margin|834 846 117|The rounded left ventricular border separates the front surface from the left pulmonary surface.|left margin
`),
      ],
    ],
    [
      'Cutaway',
      'inside',
      [
        ...section.filter((item) => !surface.some((s) => s[0] === item[0])),
        ...rows(`
Aortic root|590 442|This short segment connects the left ventricle to the ascending aorta. It contains the aortic valve and the openings of the coronary arteries.
Right ventricular outflow tract|465 763|This smooth funnel directs blood from the right ventricle through the pulmonary valve.|conus arteriosus infundibulum RVOT
Left ventricular outflow tract|593 624|Blood accelerates through this passage between the ventricular septum and anterior mitral leaflet toward the aortic valve.|LVOT
Mitral chordae tendineae|686 808|These fibrous cords tether the mitral leaflets to papillary muscles. They keep the leaflets from folding backward during contraction.|heartstrings tendinous cords
Tricuspid chordae tendineae|276 856|These cords connect the tricuspid leaflets to papillary muscles or the septum, helping the valve stay closed during a beat.|heartstrings tendinous cords
Anterolateral papillary muscle|791 909|This muscle on the lateral side of the left ventricle sends cords to both mitral leaflets.
Posteromedial papillary muscle|655 916|This left ventricular muscle tensions both mitral leaflets. Its blood supply often depends on a single coronary artery.
Anterior papillary muscle|287 955|The largest right ventricular papillary muscle arises from the free wall. It tensions the anterior and posterior tricuspid leaflets.
Trabeculae carneae|363 1073|Irregular ridges of cardiac muscle give the inner ventricular surface its distinctive texture.
Right ventricular free wall|184 952|The outer muscular wall of the right ventricle contracts against the relatively low pressure of the lung circulation.
Left ventricular free wall|825 1040|This thick wall generates the pressure needed to pump blood through the body.
`),
      ],
    ],
  ]
}
