// Landmark coordinates are in the local frame of the corresponding model.
// Each camera angle exposes the marked surface before the tour zooms in.
export const vessels = [
  ['Inferior vena cava', 291, 848, -327, 'Blood from the abdomen, pelvis and legs returns through this large vein. It enters the right atrium from below, behind the right ventricle.', 'IVC inferior caval vein'],
  ['Right coronary artery', 343, 659, 238, 'The right coronary artery follows the groove between the right atrium and ventricle. It usually supplies the AV node as well as much of the right ventricle.', 'RCA'],
  ['Left coronary artery', 619, 564, 269, 'This short trunk arises from the left aortic sinus. It usually divides into the anterior descending and circumflex arteries.', 'LCA LMCA left main coronary artery'],
  ['Left anterior descending artery', 605, 841, 300, 'The LAD runs toward the apex in the anterior interventricular groove. Its branches supply the front of the left ventricle and much of the ventricular septum.', 'LAD anterior interventricular artery'],
  ['Circumflex artery', 863, 692, 109, 'This branch of the left coronary artery wraps around the left side of the heart in the atrioventricular groove. It supplies the lateral wall of the left ventricle.', 'LCx Cx left circumflex artery'],
  ['Coronary sinus', 553, 731, -389, 'This wide channel collects most of the venous blood from the heart muscle. It runs along the back of the heart and empties into the right atrium.', 'CS cardiac veins'],
]
export const structures = [
  ['Interatrial septum', 380, 555, -28, 'This wall separates the right and left atria. On its right side, look for the shallow depression called the fossa ovalis.', 'atrial septum IAS'],
  ['Fossa ovalis', 354, 612, -50, 'This shallow oval depression marks the site of the fetal foramen ovale. Before birth, blood could pass here from the right atrium into the left.', 'oval fossa limbus foramen ovale'],
  ['Moderator band', 367, 975, 23, 'This muscular bridge crosses the right ventricle from the septum to the anterior papillary muscle. It carries part of the right bundle branch.', 'septomarginal trabecula trabecula septomarginalis'],
]
export const conduction = [
  ['Sinoatrial node', 254, 469, 74, 'The SA node usually starts each heartbeat. It sits high in the right atrium near the superior vena cava. The impulse spreads through both atria.', 'SA node sinus node pacemaker SAN'],
  ['Atrioventricular node', 385, 705, 94, 'The AV node briefly delays the impulse near the tricuspid valve. This gives the ventricles time to fill before they contract.', 'AV node AVN'],
  ['Bundle of His', 468, 765, 115, 'The impulse travels from the AV node through this bundle. It crosses the fibrous skeleton of the heart and divides into right and left bundle branches.', 'His bundle atrioventricular bundle AV bundle'],
  ['Purkinje fibers', 710, 1032, 52, 'These branching fibers rapidly spread the signal beneath the inner lining of both ventricles, helping the ventricular muscle contract in a coordinated way.', 'Purkinje fibres subendocardial network'],
]
export const additions = [...vessels, ...structures, ...conduction]
export const detailId = name => additions.findIndex(row => row[0] === name) + 1
// yaw, pitch and zoom
export const angles = [
  null, [2.69, .23, 1.64], [.42, .04, 1.85], [-.14, 0, 2.23],
  [-.22, -.04, 1.53], [-1.05, 0, 1.77], [Math.PI, .03, 1.7],
  [.24, .08, 2.28], [.26, .04, 2.56], [.09, -.08, 2.2],
  [.16, .05, 1.8], [.12, .02, 2.03], [0, 0, 2.02], [-.05, -.06, 1.57],
]
