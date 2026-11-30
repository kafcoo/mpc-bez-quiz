import { questionSources } from "./final-bank";
import data from "./supplement-questions.json";

const sources = {
  ...questionSources,
  tt: [
    "Schneider Electric · ochrana v síti TT",
    "https://www.electrical-installation.org/enwiki/TT_system_-_Principle",
  ],
  ttTimes: [
    "Schneider Electric · doby odpojení v TT",
    "https://www.electrical-installation.org/enwiki/TT_system_-_Practical_aspects",
  ],
  tn: [
    "Schneider Electric · princip a doby odpojení v TN",
    "https://www.electrical-installation.org/enwiki/TN_system_-_Principle",
  ],
  rcdVut: [
    "VUT · Bezpečnost v elektrotechnice, ochranné přístroje",
    "https://www.utee.fekt.vut.cz/sites/default/files/BEZ_2024_ZKRACENA_0.pdf",
  ],
  pe: [
    "Schneider Electric · spojitost PE",
    "https://www.electrical-installation.org/enwiki/Connection_and_choice_for_protective_earthing_conductor",
  ],
  vutOld: [
    "VUT · Bezpečnost v elektrotechnice, kap. 2.9 a 3",
    "https://www.utee.fekt.vut.cz/sites/default/files/inline-files/bbz.pdf",
  ],
  elv: [
    "Schneider Electric · požadavky SELV a PELV",
    "https://www.electrical-installation.org/enwiki/Extra_Low_Voltage_%28ELV%29",
  ],
  obstacles: [
    "Schneider Electric · ochrana polohou a zábranami",
    "https://www.electrical-installation.org/enwiki/Out-of-arm%E2%80%99s_reach_or_interposition_of_obstacles",
  ],
  bond: [
    "Schneider Electric · ochranné pospojování",
    "https://www.electrical-installation.org/enwiki/Earthing_connections",
  ],
  top: [
    "Hager · ochrana před dotykem u krytů",
    "https://assets.sc.hager.com/uk/-/media/Project/HagerDeep/United-Kingdom/Hager/B2B/Products/Catalogues-and-brochures/PDF_Brochures-and-docs/Technical-guides/Hager-Guide-to-Commercial-Installations.pdf?la=en-GB",
  ],
  rigel: [
    "Rigel Medical · příložné části a IEC 60601-1",
    "https://www.rigelmedical.com/support/electrical-safety-testing/faqs/",
  ],
  inspection: [
    "Zákon č. 251/2005 Sb. · e-Sbírka",
    "https://e-sbirka.gov.cz/sb/2005/251",
  ],
  labor: [
    "Zákoník práce, § 103 a § 105 · e-Sbírka",
    "https://e-sbirka.gov.cz/sb/2006/262",
  ],
  machines: [
    "NV č. 378/2001 Sb., § 3 · e-Sbírka",
    "https://e-sbirka.gov.cz/sb/2001/378",
  ],
  vutEnv: [
    "Schneider Electric · vnější vlivy a stupeň krytí",
    "https://download.se.com/files?p_Doc_Ref=DESW026EN&p_File_name=PrismaSeT+P_Active_DESW026EN.pdf",
  ],
  cas: [
    "Česká agentura pro standardizaci · ČSN 33 2000-3",
    "https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=17648",
  ],
  cables: [
    "Prysmian · zkoušky šíření plamene a funkce kabelu",
    "https://uk.prysmian.com/media/news/fight-against-counterfeit-cable",
  ],
};

export const supplementBank = data.map(({ source, ...question }) => {
  const [title, url] = sources[source as keyof typeof sources];
  return { ...question, sources: [{ title, url }] };
});

export const supplementQuotas = {
  networks: 8,
  protection: 8,
  work: 6,
  medical: 5,
  context: 3,
};
