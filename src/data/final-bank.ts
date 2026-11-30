import data from "./final-questions.json";

export const questionSources = {
  reg: ["NV 194/2022 Sb. · e-Sbírka", "https://e-sbirka.gov.cz/sb/2022/194"],
  law: ["Zákon 250/2021 Sb. · e-Sbírka", "https://e-sbirka.gov.cz/sb/2021/250"],
  equip: ["NV 190/2022 Sb. · e-Sbírka", "https://e-sbirka.gov.cz/sb/2022/190"],
  shock: [
    "Schneider Electric · ochrana před úrazem",
    "https://www.electrical-installation.org/enwiki/Types_of_protection_against_electric_shock",
  ],
  vut22: [
    "VUT · Bezpečnost v elektrotechnice, pracovní sešit, str. 23",
    "https://www.utee.fekt.vut.cz/sites/default/files/BEZ_Pracovni-sesit.pdf#page=23",
  ],
  vut4: [
    "VUT · Bezpečnost v elektrotechnice, pracovní sešit, str. 4",
    "https://www.utee.fekt.vut.cz/sites/default/files/BEZ_Pracovni-sesit.pdf#page=4",
  ],
  workVut: [
    "VUT · Bezpečnost v elektrotechnice, kap. 2.6–2.8",
    "https://www.utee.fekt.vut.cz/sites/default/files/inline-files/bbz.pdf#page=24",
  ],
  nets: [
    "Schneider Electric · soustavy TN, TT a IT",
    "https://www.electrical-installation.org/enwiki/Definition_of_standardised_earthing_schemes",
  ],
  effects: [
    "Schneider Electric · rizika úrazu elektrickým proudem",
    "https://www.electrical-installation.org/enwiki/General_principle_of_protection_against_electrical_shocks_in_electrical_installations",
  ],
  rcd: [
    "Schneider Electric · typy proudových chráničů",
    "https://www.se.com/nz/en/faqs/FAQ000218859/",
  ],
  ip: [
    "Schneider Electric · krytí IP a IK",
    "https://www.electrical-installation.org/enwiki/Protection_provided_for_enclosed_equipment%3A_codes_IP_and_IK",
  ],
  aid: [
    "Český červený kříž · standardy první pomoci, oddíly 2.1, 2.2 a 2.8",
    "https://www.cervenykriz.eu/files/files/cz/standardy/standardy-prvni-pomoci-2023.pdf",
  ],
  cpr: [
    "Český červený kříž · rozpoznání zástavy, 155 a AED",
    "https://www.cervenykriz.eu/aktuality/16-rijen-svetovy-den-zachrany-zivota-26",
  ],
  fire: [
    "HZS ČR · požár a elektrická zařízení",
    "https://hzscr.gov.cz/docDetail.aspx?docid=22434359&doctype=ART",
  ],
  afterFire: [
    "HZS ČR · postup po požáru",
    "https://hzscr.gov.cz/liberecky-kraj/pozar-je-uhasen-co-delat-dal",
  ],
  surge: [
    "DEHN · vnější a vnitřní ochrana před přepětím",
    "https://www.dehn.cz/cs/ochrana-pred-prepetim-rodinny-dum-s-vnejsi-ochranou",
  ],
  spdDesign: [
    "Schneider Electric · parametry svodičů přepětí",
    "https://www.electrical-installation.org/enwiki/Common_characteristics_of_SPDs_according_to_the_installation_characteristics",
  ],
  medicalIEC: [
    "IEC 60364-7-710 · výňatek k instalacím ve zdravotnických prostorech",
    "https://gso-sims-preview-doc-aws.s3-eu-west-1.amazonaws.com/gso-iec-60364-7-710-2024-en.html",
  ],
  medicalIT: [
    "Bender · zdravotnické soustavy IT a pospojování",
    "https://www.bender.de/en/solutions/healthcare/power-supply-for-medical-locations-in-accordance-with-iec-60364-7-710/",
  ],
  medicalME: [
    "IEC 60601-1 · zdravotnické elektrické přístroje",
    "https://webstore.iec.ch/en/publication/2606",
  ],
  medicalDef: [
    "IEC · pojmy základní bezpečnosti a nezbytné funkčnosti",
    "https://assets.iec.ch/public/sc62a/IEC_60601-1_Ed._4.0_Design_Specification_2023-11-03.pdf?2025011104=",
  ],
  ohm: [
    "OpenStax · Ohmův zákon",
    "https://openstax.org/books/university-physics-volume-2/pages/9-4-ohms-law",
  ],
  kirch: [
    "OpenStax · Kirchhoffovy zákony",
    "https://openstax.org/books/university-physics-volume-2/pages/10-3-kirchhoffs-rules",
  ],
  ac: [
    "OpenStax · střídavé obvody",
    "https://openstax.org/books/university-physics-volume-2/pages/15-key-equations",
  ],
};

export const finalBank = data.map(({ source, ...question }) => {
  const [title, url] = questionSources[source as keyof typeof questionSources];
  return { ...question, sources: [{ title, url }] };
});

// The simulation uses these topic quotas for the new questions.
export const finalQuotas = {
  qualification: 8,
  protection: 6,
  networks: 5,
  work: 5,
  aid: 6,
  fire: 4,
  medical: 4,
  basics: 2,
};
