import { indexPaper } from './explore.ts'
import { parsePaper } from './parse.ts'
import { rebuild } from './rebuild.ts'

// Excerpts from U. F. Ezuruike & J. M. Prieto (2014), The use of plants in the
// traditional management of diabetes in Nigeria: Pharmacological and toxicological
// considerations. https://doi.org/10.1016/j.jep.2014.05.055
// CC BY 3.0, https://creativecommons.org/licenses/by/3.0/.
// The numbered proof supplies the page numbers. Line breaks and headings were
// normalised, the split sentence on p. 3 joined and a margin query removed.
const excerpt = [
  '1', // Keep the page numbers of the proof without including its front matter.
  `1. Introduction
Ethnobotanical surveys of plants traditionally used in diabetes management in different parts of Nigeria have been carried out (Abo et al., 2008; Etuk and Mohammed, 2009; Gbolade, 2009; Soladoye et al., 2012).`,
  `2.2. Results
Data for one hundred and fifteen plants traditionally used in diabetes management in Nigeria were obtained, either from previously conducted ethnobotanical studies (Abo et al., 2008; Aiyeloja and Bello, 2006; Ajibesin et al., 2008; Etuk and Mohammed, 2009; Gbolade, 2009; Igoli et al., 2005; Lawal et al., 2010; Ogbonnia and Anyakora, 2009; Okoli et al., 2007; Olowokudejo et al., 2008); or from primary research papers (as indicated in Table 1).`,
  `3.1. In vivo hypoglycemic activity
In the case of Cucumeropsis mannii, its traditional use involves the ingestion of its ashes or its juice (Gbolade, 2009).`,
  `References
Abo, K.A., Fred-Jaiyesimi, A.A., Jaiyesimi, A.E.A., 2008. Ethnobotanical studies of medicinal plants used in the management of diabetes mellitus in South Western Nigeria. Journal of Ethnopharmacology 115, 67–71.
Etuk, E.U., Mohammed, B.J., 2009. Informant consensus selection method: a reliability assessment on medicinal plants used in north western Nigeria for the treatment of diabetes mellitus. African Journal of Pharmacy and Pharmacology 3, 496–500.
Gbolade, A.A., 2009. Inventory of antidiabetic plants in selected districts of Lagos State, Nigeria. Journal of Ethnopharmacology 121, 135–139.
Soladoye, M.O., Chukwuma, E.C., Owa, F.P., 2012. An ‘Avalanche’ of plant species for the traditional cure of diabetes mellitus in South-Western Nigeria. Journal of Natural Products and Plant Resources 2, 60–72.
Aiyeloja, A.A., Bello, O.A., 2006. Ethnobotanical potentials of common herbs in Nigeria: a case study of Enugu State. Educational Research and Review 1, 16–22.
Ajibesin, K.K., Ekpo, B.A., Bala, D.N., Essien, E.E., Adesanya, S.A., 2008. Ethnobotanical survey of Akwa Ibom State of Nigeria. Journal of Ethnopharmacology 115, 387–408.
Igoli, J.O., Ogaji, O.G., Tor-Anyiin, T.A., Igoli, N.P., 2005. Traditional medicine practice amongst the Igede people of Nigeria Part II. African Journal of Traditional, Complementary and Alternative Medicines 2, 134–152.
Lawal, I.O., Uzokwe, N.E., Igboanugo, A.B.I., Adio, A.F., Awosan, E.A., Nwogwugwu, J.O., Faloye, B., Olatunji, B.P., Adesoga, A.A., 2010. Ethno medicinal information on collation and identification of some medicinal plants in Research Institutes of South-west Nigeria. African Journal of Pharmacy and Pharmacology 4, 001–007.
Ogbonnia, S., Anyakora, C., 2009. Chemistry and biological evaluation of Nigerian plants with anti-diabetic properties, African Natural Plant Products: New Discoveries and Challenges in Chemistry and Quality. American Chemical Society, pp. 185–207.
Okoli, R.I., Aigbe, O., Ohaju-Obodo, J.O., Mensah, J.K., 2007. Medicinal herbs used for managing some common ailments among Esan people of Edo State, Nigeria. Pakistan Journal of Nutrition 6, 490–496.
Olowokudejo, J.D., Kadiri, A.B., Travih, V.A., 2008. An ethnobotanical survey of herbal markets and medicinal plants in Lagos State of Nigeria. Ethnobotanical Leaflets 12, 851–865.`,
]

// Use the same citation matching and reconstruction as a real import, with
// isolated IDs and no writes to the user's workspace.
export function examplePaper() {
  let next = 0
  const { blocks, stitches, sources } = rebuild(parsePaper(excerpt), (kind) => 'sample-' + kind + ++next, 0)
  const index = indexPaper(blocks, stitches, sources)
  const intro = index.rows[0]
  return {
    index,
    title: 'Ezuruike & Prieto · 2014',
    initial: {
      sentenceId: intro.sentence.id,
      sourceId: sources.find((s) => s.authors.startsWith('Gbolade,'))!.id,
    },
  }
}
