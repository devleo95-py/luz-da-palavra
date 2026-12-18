"use strict";

const BOOK_CODES = (
  "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL " +
  "MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV"
).split(" ");

const EXTRA_BOOKS = [
  ["TOB", "Tobias", "tb tob"], ["JDT", "Judite", "jt jdt"],
  ["ESG", "Ester (Grego)", "estg esg"], ["WIS", "Sabedoria", "sb sab wis"],
  ["SIR", "Eclesiástico", "eclo siracida sir"], ["BAR", "Baruc", "br bar"],
  ["LJE", "Carta de Jeremias", "lje cj"], ["DAG", "Daniel (Grego)", "dng dag"],
  ["S3Y", "Cântico dos Três Jovens", "s3y"], ["SUS", "Susana", "sus"],
  ["BEL", "Bel e o Dragão", "bel"], ["1MA", "1 Macabeus", "1mc 1mac"],
  ["2MA", "2 Macabeus", "2mc 2mac"], ["1ES", "1 Esdras (Grego)", "1es 1esd"],
  ["MAN", "Oração de Manassés", "man"], ["PS2", "Salmo 151", "ps2"],
  ["3MA", "3 Macabeus", "3mc 3mac"], ["2ES", "2 Esdras", "2es 2esd"],
  ["4MA", "4 Macabeus", "4mc 4mac"]
];

const CC_BY = "https://creativecommons.org/licenses/by/4.0/";
const CC_BY_SA = "https://creativecommons.org/licenses/by-sa/4.0/";
const EBIBLE = "https://ebible.org/details.php?id=";

const LOCAL_EDITIONS = [
  { id: "almeida-1911", short: "Almeida 1911", name: "Almeida Revista e Corrigida (1911)",
    source: "https://www.gutenberg.org/ebooks/62383", credit: "João Ferreira de Almeida · Lisboa, 1911", license: "Domínio público" },
  { id: "ar", short: "AR", name: "Almeida Recebida",
    source: "https://www.almeidarecebida.org/download-portuguese-bible-almeida-recebida-xml/", credit: "Bíblia Almeida Recebida · edição 1.7 (2017)", license: "Domínio público" },
  { id: "jfaal", short: "JFAAL", name: "Almeida Atualizada Livre",
    source: "https://github.com/BibliaJFAAL/JFAAL", credit: "Escrituras JFAAL © Marcos Cristiano Alves Ferreira, setembro de 2024",
    license: "CC BY 3.0 Brasil", licenseUrl: "https://creativecommons.org/licenses/by/3.0/br/",
    note: "Revisão da Almeida de 1911 com auxílio de IA." },
  { id: "blivre", short: "BLIVRE", name: "Bíblia Livre",
    source: EBIBLE + "porbr2018", credit: "Bíblia Livre © Diego Santos, Mario Sérgio e Marco Teles, fevereiro de 2018",
    original: "https://sites.google.com/site/biblialivre/", license: "CC BY 4.0", licenseUrl: CC_BY },
  { id: "bpm", short: "BPM", name: "Bíblia Portuguesa Mundial",
    source: EBIBLE + "porbrbsl", credit: "Bíblia Portuguesa Mundial · eBible.org", license: "Domínio público",
    note: "Tradução em revisão, com livros deuterocanônicos." },
  { id: "nva", short: "NVA", name: "Nova Versão de Acesso Livre",
    source: "https://www.biblianva.com.br/", credit: "Bíblia Nova Versão de Acesso Livre",
    license: "CC BY-SA 4.0", licenseUrl: CC_BY_SA,
    original: "https://git.door43.org/alexandre_brazil" },
  { id: "onbv", short: "ONBV", name: "Open Nova Bíblia Viva",
    source: "https://open.bible/bibles/biblica-open-nova-b%C3%ADblia-viva-2007", credit: "Biblica® Open Nova Bíblia Viva™ © 2007, 2010 Biblica, Inc. · Usado com permissão.",
    original: "https://www.biblica.com/", license: "CC BY-SA 4.0", licenseUrl: CC_BY_SA },
  { id: "blt", short: "BLT", name: "Bíblia Livre Para Todos",
    source: EBIBLE + "porblt", credit: "Bíblia Livre Para Todos © 2022 Free Bible Ministry, Inc.",
    original: "https://www.freebibleministry.org/", license: "CC BY-SA 4.0", licenseUrl: CC_BY_SA, note: "Edição do Novo Testamento." },
  { id: "tft", short: "TfTP", name: "Tradução para Tradutores",
    source: EBIBLE + "portft", credit: "A Bíblia Sagrada, Tradução para Tradutores © 2018 Ellis W. Deibler, Jr.",
    license: "CC BY-SA 4.0", licenseUrl: CC_BY_SA, note: "Edição do Novo Testamento." }
];

const LINKED_EDITIONS = [
  { id: "nvi", short: "NVI", name: "Nova Versão Internacional", youVersion: 129, credit: "Biblica, Inc." },
  { id: "nvi-2011", short: "NVI 2011", name: "Nova Versão Internacional (2011)", youVersion: 4360, credit: "Biblica, Inc." },
  { id: "naa", short: "NAA", name: "Nova Almeida Atualizada", youVersion: 1840, credit: "Sociedade Bíblica do Brasil" },
  { id: "ara", short: "ARA", name: "Almeida Revista e Atualizada", youVersion: 1608, credit: "Sociedade Bíblica do Brasil" },
  { id: "arc", short: "ARC", name: "Almeida Revista e Corrigida", youVersion: 212, credit: "Sociedade Bíblica do Brasil" },
  { id: "rc69", short: "RC69", name: "Almeida Revista e Corrigida (1969)", portal: "rc69", credit: "Sociedade Bíblica do Brasil" },
  { id: "acf", short: "ACF", name: "Almeida Corrigida Fiel", portal: "acf", credit: "Sociedade Bíblica Trinitariana do Brasil" },
  { id: "a21", short: "A21", name: "Almeida Século 21", youVersion: 2645, credit: "Edições Vida Nova" },
  { id: "aec", short: "AEC", name: "Almeida Edição Contemporânea", reader: "https://bibliajfa.com.br/", credit: "Editora Vida · App Bíblia JFA" },
  { id: "almeida-atual", short: "Almeida Atual", name: "Almeida de 1911 com ortografia atualizada", reader: "https://bibliaalmeida.com/", credit: "Bíblia Almeida · Encyclopaedia Biblica" },
  { id: "nvt", short: "NVT", name: "Nova Versão Transformadora", youVersion: 1930, credit: "Tyndale House Publishers" },
  { id: "ntlh", short: "NTLH", name: "Nova Tradução na Linguagem de Hoje", youVersion: 211, credit: "Sociedade Bíblica do Brasil" },
  { id: "nbv-p", short: "NBV-P", name: "Nova Bíblia Viva", youVersion: 1966, credit: "Biblica, Inc." },
  { id: "vfl", short: "VFL", name: "Bíblia Sagrada: Versão Fácil de Ler", youVersion: 200, credit: "Bible League International" },
  { id: "tb", short: "TB", name: "Tradução Brasileira", youVersion: 277, credit: "Sociedade Bíblica do Brasil" },
  { id: "kja", short: "KJA", name: "King James Atualizada", portal: "kja", credit: "Sociedade Bíblica Ibero-Americana e Abba Press" },
  { id: "bkj", short: "BKJ", name: "King James Fiel", portal: "bkj", credit: "Bíblia Online" },
  { id: "a-mensagem", short: "A Mensagem", name: "A Mensagem (paráfrase em português)", reader: "https://bibliajfa.com.br/", credit: "App Bíblia JFA" },
  { id: "arc-pt-br", short: "ARC PT-BR", name: "Almeida Revista e Corrigida (Portugal e Brasil)", youVersion: 3407, credit: "Sociedade Bíblica de Portugal" },
  { id: "arc-pt", short: "ARC PT", name: "Almeida Revista e Corrigida (Portugal)", youVersion: 215, credit: "Sociedade Bíblica de Portugal" },
  { id: "bpt", short: "BPT09", name: "A Bíblia para Todos (Edição Comum)", youVersion: 432, credit: "Sociedade Bíblica de Portugal" },
  { id: "ol", short: "OL", name: "O Livro (Portugal)", youVersion: 1967, credit: "Biblica, Inc." },
  { id: "nvi-mz", short: "mzNVI", name: "Nova Versão Internacional (Moçambique)", youVersion: 4094, credit: "Biblica, Inc." },
  { id: "fhb-pt", short: "FHB-PT", name: "Bíblia do Coração do Pai", youVersion: 4896, coverage: "nt", credit: "Spirit Media Publishing" },
  { id: "ntvdp", short: "NTVDP", name: "O Novo Testamento: Vida do Pai", youVersion: 4509, coverage: "nt", credit: "Wheat Grain Ministry" },
  { id: "avm", short: "AVM", name: "Bíblia Sagrada Ave-Maria", youVersion: 4542, coverage: "catholic", credit: "Editora Ave-Maria" },
  { id: "ntlh-ce", short: "NTLH CE", name: "Nova Tradução na Linguagem de Hoje (Edição Católica)", youVersion: 4539, coverage: "catholic", credit: "Sociedade Bíblica do Brasil" },
  { id: "bpt-catolica", short: "BPT09DC", name: "A Bíblia para Todos (Edição Católica)", youVersion: 228, coverage: "catholic", credit: "Sociedade Bíblica de Portugal" },
  { id: "matos", short: "Matos Soares", name: "Bíblia do Padre Matos Soares", portal: "matos", coverage: "catholic", credit: "Manuel de Matos Soares · Bíblia Online" },
  { id: "figueiredo", short: "Figueiredo", name: "Bíblia do Padre Antônio Pereira de Figueiredo", reader: "https://bibliatraduzida.com/", coverage: "catholic", credit: "Bíblia Traduzida · Edição de 1950" },
  { id: "capuchinhos", short: "Capuchinhos", name: "Bíblia dos Capuchinhos (Portugal)", reader: "https://biblia.capuchinhos.org/", coverage: "catholic", credit: "Difusora Bíblica" },
  { id: "pastoral", short: "Pastoral", name: "Bíblia Sagrada — Edição Pastoral", portal: "pastoral", coverage: "catholic", credit: "Paulus Editora" },
  { id: "cnbb", short: "CNBB", name: "Bíblia Sagrada — Tradução Oficial da CNBB", publisher: "https://loja.paulus.com.br/biblia-sagrada-traducao-oficial-cnbb-6-edicao/p", credit: "Edições CNBB" },
  { id: "jerusalem", short: "Jerusalém", name: "Bíblia de Jerusalém", publisher: "https://www.paulus.com.br/portal/wp-content/uploads/2023/08/catagolo_biblico.pdf", credit: "Paulus Editora" },
  { id: "nova-pastoral", short: "Nova Pastoral", name: "Nova Bíblia Pastoral", publisher: "https://www.loja.paulus.com.br/biblia-pastoral-media-cristo-capa-cristal/p", credit: "Paulus Editora" },
  { id: "peregrino", short: "Peregrino", name: "Bíblia do Peregrino", publisher: "https://www.paulus.com.br/portal/wp-content/uploads/2023/08/catagolo_biblico.pdf", credit: "Paulus Editora" },
  { id: "teb", short: "TEB", name: "Tradução Ecumênica da Bíblia", publisher: "https://www.paulus.pt/products/biblia-teb", credit: "Edições Loyola" }
];

const PORTAL_BOOK_CODES = (
  "gn ex lv nm dt js jz rt 1sm 2sm 1rs 2rs 1cr 2cr ed ne et jó sl pv ec ct is jr lm ez dn os jl am ob jn mq na hc sf ag zc ml " +
  "mt mc lc jo atos rm 1co 2co gl ef fp cl 1ts 2ts 1tm 2tm tt fm hb tg 1pe 2pe 1jo 2jo 3jo jd ap"
).split(" ");
const PORTAL_CATHOLIC_CODES = { TOB: "tb", JDT: "jt", WIS: "sb", SIR: "eclo", BAR: "br", "1MA": "1mc", "2MA": "2mc" };
