# PT/EN glossary

The reference for UI wording in `web/src/strings.en.ts` and `web/src/strings.pt.ts`. It was agreed during the 0.6.0 review ([report](reports/0.6.0-i18n-theme.md), [review](reports/0.6.0-i18n-theme-review.md)). Check new terms against it, and add a row when a new domain term appears.

## Rules

- **European Portuguese, AO 1990 spelling** ("atividades", "projetos", "Diretiva", "desatualizada"). Never Brazilian Portuguese.
- **Place names are never translated.** Parish, concelho and district names come from CAOP as they are. Basemap labels show OpenStreetMap's own `name:pt` / `name:en`.
- **Official terms win over plain ones:** concelho, freguesia, Câmara Municipal, PDM em vigor, RNAP, Rede Natura 2000, índice de envelhecimento, Censos. PNCT stays as is.
- **Tone:** plain, polite and impersonal, addressing the reader with the third-person "você" form implied by the verb ("Confirme…", "Tente novamente", "Aumente o zoom"), never "tu". Keep sentences short; the phone legend is narrow, and Portuguese runs ~20–30% longer than English.
- **No "de + place name" in sentences:** say "do concelho" and leave the name in the panel title ("Nenhuma freguesia do concelho é PNCT"), so "de Porto" / "do Porto" contractions can't go wrong.
- **Hedges:** data is "apenas indicativo", never a verdict, and the PDM do município decides.
- **Numbers and dates** use `Intl` in the active locale: "8 360", "4,2", "12,3%", "outubro de 2026". Never format them by hand.

### European vs Brazilian choices

| Use (PT-PT) | Not (PT-BR) | Where |
|---|---|---|
| ligação / ligações | link, conexão | property links; "Verifique a ligação" (network) |
| separador | aba | "abre num novo separador" |
| Contactos | Contatos | câmara contacts |
| A carregar… | Carregando… | every loading state |
| ecrã, telemóvel, transferir, registo | tela, celular, baixar, registro | not in the UI yet; use these if needed |
| na mesma; Em regra | mesmo assim; Em geral | explainer |
| corresponde-lhe (enclisis) | lhe corresponde | link descriptions |
| Site | Sítio | kept: the usual word in Portugal |

### Kept in Portuguese in the English UI too

- Idealista's own search terms: Comprar/Arrendar, Terrenos/Casas/Prédios, Urbano/Urbanizável/Não urbanizável.
- Administrative terms: "Freguesia" and "Concelho" (panel kickers, search tags), "Distrito", "Câmara Municipal", PDM, PIP (*Pedido de Informação Prévia*), *artigo urbano*, *urbano*/*rústico*, REN/RAN.
- ICNF's RNAP designations ("Parque Natural", "Reserva Natural", …), as in the data.

## Terms

| EN | PT |
|---|---|
| parish | freguesia |
| concelho / municipality | concelho (Idealista's page: "município") |
| district | distrito |
| Câmara Municipal | Câmara Municipal (in sentences: "a câmara") |
| PNCT territory (badge) | Território PNCT |
| Not PNCT | Fora do PNCT |
| Only PNCT (filter) | Só PNCT |
| Whole concelho PNCT / Partly PNCT | Concelho inteiro no PNCT / Parcialmente no PNCT |
| Concelho boundary | Limite de concelho |
| Legend | Legenda |
| All / Show the whole country (button under the zoom buttons) | Tudo / Ver o país inteiro |
| Housing and income (card) | Habitação e rendimentos |
| median price of homes sold | valor mediano das vendas de habitações (INE: alojamentos familiares) |
| gross income declared per taxpayer | rendimento bruto declarado por sujeito passivo |
| average monthly earnings of employees | ganho médio mensal dos trabalhadores por conta de outrem |
| Towns (concelho seats) (legend) | Sedes de concelho |
| Coruche · 10 km (edge pointer; aria: "…, 10 km away, off the map") | Coruche · 10 km (aria: "…, a 10 km, fora do mapa") |
| Shortlist (★, star a place) | Favoritos (★); "Adicionar aos favoritos" |
| Shared shortlist | Favoritos partilhados |
| Copy link | Copiar ligação |
| Concelho coverage / PNCT coverage | Cobertura do concelho / Cobertura PNCT |
| Property search | Pesquisa de imóveis |
| Property type / Land type / Operation | Tipo de imóvel / Tipo de terreno / Operação |
| Search this parish on Idealista | Pesquisar esta freguesia no Idealista |
| link(s) | ligação / ligações |
| opens in a new tab | abre num novo separador |
| Nature protection | Proteção da natureza |
| Protected areas (RNAP) | Áreas protegidas (RNAP) |
| Natura 2000 (toggle) | Rede Natura 2000 |
| Under protection: X% | Sob proteção: X% |
| Indicator, not a verdict — check the municipal PDM. | Apenas indicativo — confirme no PDM do município. |
| Zoom in to see protected areas | Aumente o zoom para ver as áreas protegidas |
| Birds / Habitats Directive | Diretiva Aves / Diretiva Habitats |
| Population | População |
| N people (stat tile: number, label, year) | N habitantes |
| people/km² | hab./km² |
| ageing index | índice de envelhecimento |
| X older people (65+) per child | X idosos (65+) por jovem (0–14) |
| change between Censuses (stat tile) | variação entre Censos |
| −80% vs. Portugal (stat tile) | −80% vs. Portugal |
| Censuses | Censos |
| PDM in force / PDM documents | PDM em vigor / Documentos do PDM |
| Urbanism | Urbanismo |
| Website | Site |
| Report outdated info | Comunicar informação desatualizada |
| Official PDM maps: SNIT (DGT) | Plantas oficiais do PDM: SNIT (DGT) |
| Boundaries / Basemap | Limites / Mapa de base |
| © OpenStreetMap contributors | © contribuidores do OpenStreetMap (OSM's own PT wording) |
| reuse terms not confirmed | condições de reutilização não confirmadas |
| not available (missing value) | não disponível (shown after "—") |
| Theme: Auto (system) / Light / Dark | Tema: automático (sistema) / claro / escuro |
| Language | Idioma |
| 3D view: on / off | Vista 3D: ligada / desligada |
| reduced motion (the OS setting) | movimento reduzido (iOS/Android PT-PT: "Reduzir movimento") |
| Language, theme and 3D view (settings group) | Idioma, tema e vista 3D |
| Expand / Collapse panel | Expandir / Recolher painel |
| Land check (panel kicker) | Verificação do local |
| Check a spot (toolbar button) | Verificar local |
| Tap / Click anywhere to check a spot (check-mode toast) | Toque / Clique em qualquer ponto para verificar |
| Enter checks the centre · Esc exits (check-mode keyboard toast) | Enter verifica o centro · Esc sai |
| Show the full report (the land check peek) | Mostrar o relatório completo |
| Wildfire hazard (ICNF's structural map) | Perigosidade de incêndio rural (ICNF's term; "Perigosidade de incêndio" in the legend) |
| hazard classes: Very low … Very high | Muito baixa, Baixa, Média, Alta, Muito alta (ICNF's names, from landcheck.meta.json) |
| Not classified (no hazard class) | Não classificado |
| hazard classification, not a building rule | classificação da perigosidade, não uma regra de construção |
| fire-protection rules (in force there) | regras de defesa contra incêndios (aí em vigor) (DL 82/2021 / PMDFCI wording: "defesa da floresta contra incêndios") |
| priority prevention and safety areas (APPS) | áreas prioritárias de prevenção e segurança (APPS) (DL 82/2021's term) |
| building restrictions | restrições à edificação (DL 49/2022's term) |
| sub-regional commissions | comissões sub-regionais (de gestão integrada de fogos rurais) |
| Result: this parish is PNCT territory / not PNCT territory / not confirmed | Resultado: esta freguesia é território PNCT / está fora do PNCT / por confirmar |
| Outside mainland Portugal | Fora de Portugal continental |
| fixed broadband and fibre | banda larga fixa e fibra |
| downloaded (a dataset) | transferidos (PT-PT, not "baixados") |
| licensing (câmara) | licenciamento |
| sources disagree (a disputed parish) | fontes divergentes |
| as amended (of a portaria) | na redação em vigor |
| check with Finanças/IEFP | confirme junto das Finanças/IEFP |
| Nearby services (panel block, legend toggle) | Serviços próximos |
| Health centre (SNS primary care: centro de saúde, USF, UCSP) | Centro de saúde |
| SNS emergency service (hospital or SUB) | Urgência do SNS |
| Primary school (1.º ciclo) / Secondary school | Escola do 1.º ciclo / Escola secundária |
| Train station | Estação de comboios (not "estação de trem") |
| by car / by road / in a straight line | de carro / por estrada / em linha reta |
| From Monsanto, by car (where the times are measured from) | A partir de Monsanto, de carro |
| the concelho seat | a sede do concelho |
| 1 km grid (land check) | grelha de 1 km |
| Estimates without traffic, not travel advice | Estimativas sem trânsito, não são indicações de viagem |
| In an emergency, call 112 | Em caso de emergência, ligue 112 |
| Layers (parish panel button; the layer stack) | Camadas |
| map layers of the parish / sheet (one layer of the stack) | camadas do mapa da freguesia / camada |
| Base · Water · Roads & rail · Outline (sheets) | Base · Água · Estradas e ferrovia · Limite |
| Stack / Flat (layout toggle) | Pilha / Lado a lado (not "Plano": ambiguous) |
| Back to map | Voltar ao mapa |
| Nothing mapped here | Nada mapeado aqui |
| Could not be drawn | Não foi possível desenhar |
| Drawing… | A desenhar… |
| report version / generated (report footer) | versão do relatório / gerado em |
| Questions to ask (report checklist) | Perguntas a fazer |
| land registry certificate / tax record (in the checklist) | certidão permanente do registo predial / caderneta predial (kept in PT in the EN report) |
| promissory contract | contrato-promessa |
| Not included / Not covered (report sections) | Não incluído / Não abrangido |
| Get the full land report: €19 (fake-door button, fakedoor.ts) | Obter o relatório completo do terreno: 19 € (price after the number, as `Intl` formats pt-PT) |
| Full land reports aren’t available yet (dialog title) | Os relatórios completos do terreno ainda não estão disponíveis |
| planning data (what a full report would add) | informação de ordenamento do território |
| Email (field label) / email (noun in text) | E-mail / e-mail |
| Notify me (submit) | Avisem-me |
| Email me once when reports launch (consent) | Enviem-me um e-mail, uma única vez, quando os relatórios forem lançados |
| Privacy note (link) / Privacy (About heading) | Nota de privacidade / Privacidade |
| No tracking, no sharing | Sem rastreio nem partilha |
| Open in Google Maps (satellite) (link out, gmaps.ts) | Abrir no Google Maps (satélite) ("Google Maps" is a product name, never translated) |
| this view / this spot (what the link opens) | esta vista / este local |
| Visit statistics are off / on in this browser (?analytics=off, on) | Estatísticas de visitas desativadas / ativadas neste navegador |
| flat and north-up (no tilt, north at the top) | sem inclinação e com o norte para cima |
| Mining area / prospecting area (energy.ts) | Área mineira / área de prospeção |
| granted / applied for / application published / reserved (DGEG's Concedido, Pedido, EmPublicacao, Reservada) | concedida / pedida / pedido publicado / reservada |
| operating licence / production licence | licença de exploração / licença de produção |
| wind turbine / solar plant | aerogerador / central solar |
