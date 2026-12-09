# Build check sources for one concelho: Viseu (research, 2026-12-09)

Question: which online sources would a land buyer need to answer "can I build on this plot in Viseu?", and could pnct-map (a) query each one automatically, (b) only deep-link to it, or (c) not use it at all?

This is research only, with no app changes. I opened every link below live on **2026-12-09**, so every "checked on" date is that day. Downloads are in `data/manual/viseu/` (gitignored): `pdf/` for the PDFs, `probes/` for the capabilities documents and catalogue records, and `identify/` for the raw point-query responses. Screenshots and rendered pages are in `.artifacts/viseu/`.

Context: 6 of Viseu's parishes are PNCT parishes: Calde, Cavernães, Cota, Ribafeita, São Pedro de France, and the União das freguesias de Barreiros e Cepões (`data/processed/pnct_parishes.csv`).

## Summary verdict

| Source | Verdict | Why |
|---|---|---|
| **DGT CRUS Viseu** (PDM land class from the Planta de Ordenamento in force), WFS | **Automatable** | Public WFS with point and bbox queries. Its data carries `Data_PublicacaoPDM 2023-03-17`, so it matches the PDM in force. It agrees with the câmara's layer at all 5 test points. CC BY 4.0 (see the licence note). |
| **DGT SRUP RAN**, WFS | **Automatable** | Public WFS; it agrees with the câmara's RAN layer at all 5 points. CC BY 4.0. The feature date is unclear (see 4). |
| **DGT SRUP REN**, WMS GetFeatureInfo (the WFS returns 503) | **Automatable with caveats** | GetFeatureInfo returns the REN in force, with its legal act (Aviso 165/2021) and the DR link. The WFS was down (HTTP 503), and one query took 87–90 s. CC BY 4.0. |
| **Câmara ArcGIS REST** (`sig.cmviseu.pt/arcgis`): every PDM sheet, including REN, RAN, wildfire hazard and heritage | **Technically automatable; licence unclear, so curated link for now** | Anonymous `identify`/`query` work on all 11 PDM services, each in under 1.2 s. No licence or terms of use are stated anywhere. It is the only queryable source for the other constraints (C1: servidões; C4: the PDM wildfire map; C5: heritage; B9: flood zones, aerodrome). |
| Câmara Geocortex viewer "PDM – Emissão de Plantas" | **Curated link** | Interactive only; it stayed on its splash screen in my session. |
| PDM regulamento (Aviso 5793/2023 and the 2013 base text) | **Curated links + manual reading** | Text PDF. The 2023 republication prints unchanged table cells as "…", so the rules need the 2013 table too (see 6). |
| Planta de Ordenamento / Condicionantes PDFs (2023) | **Curated links** | A0 at 1:25 000. The Ordenamento is a vector PDF; every Condicionantes sheet is a 300 dpi raster. |
| DR chain of the PDM and REN; CCDR Centro lists | **Curated links** | Reference only. CCDR Centro blocks non-browser clients (HTTP 517, "DiamWall"). |
| PIP: forms, required documents, fees (RTUNA) | **Curated links + manual** | PDFs; submission is by e-mail or in person. Nothing can be queried, and pnct-map must not submit anything. |
| Interpreting the rules (who counts as "agricultor", RAN/REN regime exceptions, PDM exceptions) | **Manual only** | Not data. The regulamento does not define "agricultor". |
| DGT PCGT (`pcgt.dgterritorio.gov.pt`) | **Not usable** | It timed out from curl and from the browser. |
| DGADR RAN viewer | **Not found** | See 4. |

## Source table

All rows were checked on 2026-12-09.

| Source | URL | Format | Machine-readable? | Licence | Notes |
|---|---|---|---|---|---|
| CCDR Centro: PDM Viseu em DR | https://www.ccdrc.pt/pt/pdm-viseu-em-dr/ | HTML list + PDF copies of the DR notices | No | Not stated | Lists 5 acts, 2013–2023. Browser only (curl gets HTTP 517). |
| CCDR Centro: REN Viseu | https://www.ccdrc.pt/pt/ren-viseu/ | HTML list + PDF copies | No | Not stated | Lists 4 acts, 2015–2021. Browser only. |
| CM Viseu: "Novo Plano Diretor Municipal" (the 2023 PDM in force) | https://www.cm-viseu.pt/pt/areas-servicos/urbanismo-ordenamento-do-territorio/novo-plano-diretor-municipal/ | HTML + PDFs | No | Not stated | Regulamento (Aviso 5793/2023 PDF), 3 Ordenamento + 5 Condicionantes sheets at 1:25 000, and the other plan documents. |
| CM Viseu: "Plano Diretor Municipal de 2013" | https://www.cm-viseu.pt/pt/areas-servicos/urbanismo-ordenamento-do-territorio/plano-diretor-municipal-de-2013/ | HTML + JPG/PDF | No | Not stated | The page calls it the "antigo" (former) PDM. It holds the 2013 regulamento PDF, needed to read the 2023 tables. |
| Regulamento: Aviso 5793/2023 (republication) | https://www.cm-viseu.pt/fotos/documentos_categorias_ficheiros/aviso_5793_2023_6299944176414ab2ab8cad.pdf | Text PDF, 177 pp. (iText) | Text extractable | Not stated (an official DR text) | The republication starts at DR p. 507. Table cells kept from 2013 are printed as "…". |
| Regulamento 2013 (Aviso 12115/2013) | https://www.cm-viseu.pt/fotos/documentos_ficheiros/aviso_pdm_2__20201917775ffaf2bcc1f97.pdf | Text PDF, 49 pp. | Text extractable | Not stated | Gives the table headers and the rows that 2023 left as "…". |
| Planta de Ordenamento B1 (soil classification) | https://www.cm-viseu.pt/fotos/documentos_categorias_ficheiros/b1.classificacao_e_qualificacao_do_solo_9245412466414ab526cc36.pdf | **Vector** PDF (AutoCAD 2022), A0, 1:25 000, 39 MB | Vector, but not georeferenced as such | Not stated | B8 and B9 are at the same scale; I did not download them. |
| Planta de Condicionantes C1–C5 (C1 servidões, C2 REN, C3 RAN, C4 wildfire, C5 heritage) | e.g. https://www.cm-viseu.pt/fotos/documentos_categorias_ficheiros/c2.condionantes_ren_16093766326414aba06f77a.pdf | **Raster** PDF: 300 dpi strips, no text layer, A0, 1:25 000, 9–30 MB | No | Not stated | C1, C2, C3 and C5 were downloaded and checked; C4 was checked only by HEAD (30 MB). |
| Câmara ArcGIS REST | https://sig.cmviseu.pt/arcgis/rest/services?f=json | ArcGIS Server 11.5 MapServer (Map, Query, Data), EPSG:3857 | **Yes**, anonymous | **Not stated** | No WMS or WFS: `WMSServer` and `WFSServer` return HTTP 400. `Terrenos_Particulares` requires a token. |
| Câmara Geocortex viewer | https://sig.cmviseu.pt/MuniSIG/Html5Viewer/Index.html?configBase=https://sig.cmviseu.pt/MuniSIG/REST/sites/EmissaodePlantas/viewers/PDM/virtualdirectory/Resources/Config/Default | Web app | No (sits on top of the ArcGIS services above) | Not stated | `cm-viseu.pt/.../sistema-de-informacao-geografica-sig/` redirects here (HTTP 302). |
| DGT CRUS Viseu | https://servicos.dgterritorio.pt/SDISNITWFSCRUS_1823_1/WFService.aspx?service=WFS&request=getcapabilities (WMS: `SDISNITWMSCRUS_1823_1`) | WFS 2.0, EPSG:3763, GML/GeoJSON/CSV | **Yes** | CC BY 4.0 (dados.gov.pt; SNIG record `b8c0f602-…`) | dados.gov.pt: https://dados.gov.pt/datasets/carta-do-regime-de-uso-do-solo-viseu |
| DGT SRUP RAN | https://servicos.dgterritorio.pt/SDISNITWFSSRUP_RAN_PT1/WFService.aspx?service=WFS&request=getcapabilities&VERSION=2.0.0 | WFS 2.0 + WMS, EPSG:3763 | **Yes** | CC BY 4.0 (SNIG `528a3b46-…`) | https://dados.gov.pt/datasets/srup-reserva-agricola-nacional |
| DGT SRUP REN | https://servicos.dgterritorio.pt/SDISNITWMSSRUP_REN_PT1/WMService.aspx?service=WMS&request=getcapabilities | WMS 1.3.0 (GetFeatureInfo works); 6 WFS endpoints | WMS: **yes**. WFS: **no** (PT1 and CENTRO return HTTP 503) | CC BY 4.0 (SNIG `ad95b02a-…`) | https://dados.gov.pt/datasets/srup-reserva-ecologica-nacional |
| DGT SNIT geoportal | https://snit-mais.dgterritorio.gov.pt/portalsnit/ | Web app | Not probed beyond loading | As in the SNIG records | It loads in the browser; the bare host returns HTTP 401 to curl. |
| DGT PCGT entry "PDM – VISEU (Adequação ao RJIGT)" | https://pcgt.dgterritorio.gov.pt/node/11446 | — | — | — | **Unreachable**: timed out from curl and from the browser. |
| PIP form (Anexo I, Portaria 320/2026/1) | https://www.cm-viseu.pt/fotos/editor2/urbanismo/novos_documentos_urbanismo_1_outubro_2026/anexo_i_requerimento_licenca_comunicacao_previa_pedido_de_informacao_previa_2026.pdf | Editable PDF | No | — | Listed on https://www.cm-viseu.pt/pt/municipio/formularios/gestao-urbanistica/modelos-oficiais-portaria-n-320-2026-1/ |
| PIP required documents (Anexo V) | https://www.cm-viseu.pt/fotos/editor2/urbanismo/novos_documentos_urbanismo_1_outubro_2026/anexo_v_elementos_instrutorios_2026.pdf | PDF | No | — | Section I (art. 14(1) RJUE); item 24 (art. 14(2), building works). |
| Electronic submission rules (Norma CMV 01, 2024) | https://cm-viseu.pt/fotos/documentos_categorias_ficheiros/00_norma_inst_cmv_01_normas_de_instrucao_de_processos_em_formato_eletronico_2024_1276626320664f03350d038.pdf | PDF | No | — | Submission by e-mail; see 7. |
| RTUNA (Regulamento n.º 1290/2024) | https://www.cm-viseu.pt/fotos/documentos_ficheiros/regulamento_de_taxas_urbanisticas_de_natureza_administrativa_do_municipio_de_viseu_16224460646736763fc02ba.pdf | PDF | No | — | Fee rules; the amounts are in Anexo I. |
| RTUNA fee table, "ANO 2025" | https://www.cm-viseu.pt/fotos/documentos_ficheiros/rtuna_tabela_taxas_2025.xlsx_18852774616777d9e1d7447.pdf | PDF (exported from xlsx) | No | — | Quadro IX = PIP fees. No 2026 table found. |

**Licence note (DGT).** On 2026-12-09 all three SNIG records (CRUS Viseu, RAN, REN) carry the same constraint text. It keeps the old clause ("destina-se à consulta e visualização, sendo interdita a sua comercialização") but now also states that the data "é disponibilizada em regime de dados abertos, ao abrigo da licença Creative Commons Attribution 4.0 International (CC BY 4.0)". `docs/land-check/DATA.md` records the REN licence as **conflicting**, based on metadata of 2026-06-22 that had only the consultation clause. The explicit CC BY sentence weakens that blocker. The "no commercialisation" clause still sits beside it, so I would still confirm with DGT before deciding. The REN WFS is still down (HTTP 503), so the other blocker remains.

## 1. PDM in force: the chain

**In force:** the 1st revision (Aviso 12115/2013), as amended up to the **2nd amendment, Aviso 5793/2023** (DR 55, II série, 2023-03-17), which also adapts the plan to Decreto-Lei 80/2015. I found nothing newer. I looked in four places: the CCDR Centro list, both cm-viseu.pt PDM pages, a DR search, and web searches for 2024–2026 notices. One search hit, Aviso 8101/2025, turned out to be Viana do Castelo's. Regulamentos 1289/2024 (RMUE) and 1291/2024 (compensations) are municipal regulations, not PDM amendments.

| Year | Act | DR | Type | Source checked |
|---|---|---|---|---|
| 1995 | RCM 173/95 | DR 291, I-B, 1995-12-19 | Original PDM ratified | [DR](https://diariodarepublica.pt/dr/detalhe/resolucao-conselho-ministros/173-1995-643892) (DR search listing) |
| 2013 | **Aviso 12115/2013** | DR 188, II, 2013-09-30 | 1st revision | [DR](https://diariodarepublica.pt/dr/detalhe/aviso/12115-2013-1597499), opened |
| 2016 | **Aviso 8560/2016** | DR 129, II, 2016-07-07 | 1st material correction (regulamento) | [DR](https://diariodarepublica.pt/dr/detalhe/aviso/8560-2016-74890922), opened |
| 2019 | **Aviso 12730/2019** | DR 151, II, 2019-08-08 | 1st amendment (RERAE) | [DR](https://diariodarepublica.pt/dr/detalhe/aviso/12730-2019-123813762), opened |
| 2019 | Aviso 14954/2019 | DR 184, II, 2019-09-25 | Procedural: starts the amendment with adaptation to DL 80/2015 | [cm-viseu.pt PDF](https://www.cm-viseu.pt/fotos/editor2/aviso_n._14954_2019_deliberacao_dr.pdf) |
| 2020 | **Aviso 3576/2020** | DR 43, II, 2020-03-02 | 2nd material correction | CCDR Centro list only. DR detail link **not found**; its content is **unclear**. |
| 2021 | Aviso 7466/2021 | DR 78, II, 2021-04-22 | Procedural: extends the amendment deadline by 18 months | [cm-viseu.pt PDF](https://www.cm-viseu.pt/fotos/editor2/avison._7466_2021_prorrogacao_prazo_alteracao_pdmv.pdf) |
| 2023 | **Aviso 5793/2023** | DR 55, II, 2023-03-17 | 2nd amendment + adaptation to DL 80/2015; republishes the regulamento | [DR](https://diariodarepublica.pt/dr/detalhe/aviso/5793-2023-210468265), opened; [cm-viseu.pt PDF](https://www.cm-viseu.pt/fotos/documentos_categorias_ficheiros/aviso_5793_2023_6299944176414ab2ab8cad.pdf) |

**Consolidated regulamento:** the 2023 Aviso's annex, "Republicação do regulamento" (PDF p. 79 onward, DR p. 507 onward). It is **not fully consolidated**: tables changed in 2023 print only the changed cells, and even the column headers are "…" (see `.artifacts/viseu/aviso5793_p533-105.png`). Reading a row therefore needs the 2013 table for the headers and for the rows left unchanged.

**Current plantas** (from the 2023 package): 1:25 000, A0.
- Ordenamento B1 (classification and qualification of the soil): vector PDF exported from AutoCAD.
- Ordenamento B8 (orientações executórias e perequativas) and B9 (outras condicionantes): not downloaded.
- Condicionantes C1–C5 (C1 servidões, C2 REN, C3 RAN, C4 wildfire hazard and risk, C5 classified heritage): raster PDFs, 300 dpi, no text layer.
- Other elements: EE1 Estrutura Ecológica, I1 infrastructure, noise zones (I) and urban commitments (CP1), all on the "Novo PDM" page.

All files are dated (`last-modified`) 2023-03-17. No shapefile or other GIS download is offered on cm-viseu.pt.

## 2. Câmara GIS viewer and services

- **Viewer:** Geocortex Essentials "PDM – Emissão de Plantas" (site id `EmissaodePlantas`). The câmara's SIG page redirects to it. In my session it stayed on the splash screen (`.artifacts/viseu/sig_cmviseu_viewer_splash.jpg`).
- **Geocortex REST:** `https://sig.cmviseu.pt/MuniSIG/REST/sites?f=json` lists 11 sites, including "Gestao Urbanistica", "Viseu Interativo" and some test sites.
- **ArcGIS Server 11.5** at `https://sig.cmviseu.pt/arcgis/rest/services?f=json`. It is federated with a portal (`owningSystemUrl …/portal`, token security), but the PDM services answer anonymously.
- **No OGC services:** `…/MapServer/WMSServer?request=GetCapabilities` and `WFSServer` return HTTP 400 (ArcGIS error page). `/geoserver/ows` and `/server/rest/services` return 404. I found no download.

PDM services, all `MapServer` with `capabilities: Map,Query,Data`, `maxRecordCount 2000` and EPSG:3857 (layer names as served):

| Service | Main layers |
|---|---|
| `PO_B1_Classificação_e_Qualificação_do_Solo` | Solo Rústico: Espaços Agrícolas (20); Espaços Florestais de Produção (22) and de Conservação (23); Espaços Naturais e Paisagísticos (24); Aglomerados Rurais (27); Áreas de Edificação Dispersa (28); … Solo Urbano: C0–C4, H1–H4, V1/V2, U, A1/A2, Baixa Densidade |
| `PO_B8_Orientações_Executórias_e_Perequativas` | UOPG A/B/C, UOPG-P, UOPG-G, rural land fit for economic activities |
| `PO_B9_Outras_Condicionantes` | Aerodrome and heliport protection zones, railway corridor + no-build strip, **Zonas Inundáveis**, unclassified heritage |
| `PC_C1_Condicionantes_Vários` | 85 layers: water domain, reservoir protection, mineral water, quarries, Regime Florestal, Rede Natura 2000, roads and their **zonas de servidão**, power lines, gas pipeline, … |
| `PC_C2_Carta_de_Reserva_Ecológica_Municipal` (sic) | **REN**: Leitos e Margens, Albufeiras + protection strips, Cabeceiras, Áreas de Máxima Infiltração, Zonas Ameaçadas pelas Cheias, Risco de Erosão, Escarpas; exclusions ("Áreas efetivamente já comprometidas", "… satisfação de carências") |
| `Carta_de_Reserva_Agrícola_Nacional` | **RAN** (607 polygons), plus "Proposta de exclusão da RAN decorrente da discussão pública" (1) and "… com processo de concertação" (39) |
| `PC_C4_Carta_de_Perigosidade_e_Risco_de_Incêndio` | Muito Baixa … Muito Alta, Sem Perigosidade |
| `PC_C5_Carta_do_Património_Arqueológico_e_Arquitetónico` | Classified heritage, ZEP (incl. proposed), ZGP |
| `EE1_…`, `I1_…`, `I_…`, `Estudos_de_Planeamento` (ARU, alignment plans, urban pressure zone) | — |

Data-quality notes:
- The REN layer uses the older REN category names (Cabeceiras, Áreas de Máxima Infiltração, Zonas Ameaçadas pelas Cheias).
- Its edit dates run from 2023-02-16 to **2024-08-26**, and B1's to 2024-06-27. Both are later than the 2023 publication, so whether the service still matches the published sheets is **unclear**.
- The RAN service mixes the RAN with "proposta de exclusão" layers. Whether those exclusions were approved is **unclear**.
- B9 features carry `s_planta: "B8"`.
- `fonte_inf` and `data_inf` are null on the RAN and REN features.

## 3. REN

**In force:** the delimitation of **Portaria 167/2015** (DR 108, I série, 2015-06-04), made within the PDM revision, as amended by:
- Despacho 7882/2019 (DR 171, II, 2019-09-06), 1st amendment;
- Despacho 9255/2019 (DR 197, II, 2019-10-14), 2nd amendment;
- **Aviso 165/2021** (DR 3, II, 2021-01-06), 3rd amendment under RERAE. It excludes area E77 and **republishes the Carta da REN**.

Evidence:
- The CCDR Centro REN page (opened).
- [Portaria 167/2015 on DR](https://diariodarepublica.pt/dr/detalhe/portaria/167-2015-67401242) (opened). Its preamble says the earlier delimitation was RCM 95/96.
- [RCM 95/96](https://diariodarepublica.pt/dr/detalhe/resolucao-conselho-ministros/95-1996-427396): marked "Revogado" in DR search.
- The [Aviso 165/2021 PDF](https://files.diariodarepublica.pt/2s/2021/01/003000000/0020500206.pdf) (downloaded). It cites the chain 167/2015 → 7882/2019 → 9255/2019.
- The DGT REN WMS (below), which returns `SERV_LEI: AVISO 165/2021`.

I found no REN act for Viseu after 2021 (CCDR page, DR search, web search). A web result for "Aviso 17483/2019" turned out to be São Pedro do Sul's REN. I did not resolve DR detail links for the two despachos; the CCDR list and Aviso 165/2021 cite them.

**Formats:**
- The 2023 PDM sheet C2 is a raster PDF at 1:25 000.
- The câmara's ArcGIS layer is vector and queryable (see 2).
- DGT SRUP REN: a WMS whose GetFeatureInfo works, and 6 WFS endpoints, of which PT1 and CENTRO returned HTTP 503 (twice each). dados.gov.pt lists only these services, with no file download.
- The CCDR Centro page offers only PDF copies of the DR acts.

DGT feature attributes for Viseu: `DESIGNACAO: "DELIMITAÇÃO DA REN DO CONCELHO - 1ª ALTERAÇÃO"`, but `SERV_LEI: AVISO 165/2021`, which that Aviso itself calls the 3.ª alteração (**inconsistent label**). Other attributes: `GEOMETRIA_DATA 14/11/2022`, `GEOMETRIA_RIGOR 1/25000`, `LEI_TIPO DL 239/2012`.

## 4. RAN

- **PDM:** sheet **C3** of the Planta de Condicionantes, "Carta de Reserva Agrícola Nacional", 1:25 000. Raster PDF, 22.5 MB.
- **Câmara:** ArcGIS service `Carta_de_Reserva_Agrícola_Nacional`, vector and queryable; caveats in 2.
- **DGT SRUP RAN:** WFS + WMS, vector, EPSG:3763, CC BY 4.0. The Viseu feature at the test points reads `DINÂMICA: Alteração`, `AUTOR: CM_Vetor_13345_SSAIGT`, `RIGOR 1/25000`, `DATA 2025-07-03`. I found no 2025 RAN act for Viseu, so what that date marks is **unclear**: a load date, or an amendment I did not find.
- **DGADR / DRAP Centro:** no RAN viewer or download was found (web search only; I did not browse dgadr.gov.pt in depth).

## 5. National sources (DGT SNIT/PCGT, dados.gov.pt)

- **dados.gov.pt** (API searched on 2026-12-09):
  - "Carta do Regime de Uso do Solo – Viseu" (DGT, `cc-by`, updated 2026-03-06): WFS `SDISNITWFSCRUS_1823_1` and WMS `SDISNITWMSCRUS_1823_1`. The CRUS is "extraída da Planta de Ordenamento do PDM em vigor", with classes normalised to Decreto Regulamentar 15/2015.
  - SRUP RAN (`cc-by`, updated 2026-03-06) and SRUP REN (`cc-by`, updated 2026-06-22), national.
  - A search for "plano diretor municipal viseu" returns 0 datasets. No municipal Viseu dataset exists there; there are Águeda PDM datasets, but none for Viseu.
- **SNIG catalogue:** records `b8c0f602-d98c-4f84-b1fd-04a37c7e9c4f` (CRUS Viseu), `528a3b46-555a-4472-85d3-d06c18c34be5` (RAN) and `ad95b02a-fbd2-4b8e-89b6-f699a9ff3c0d` (REN). Constraint text is in the licence note above.
- **SNIT geoportal:** loads in the browser. A DGT tutorial says each plan's sheets can be viewed there as WMS. I did not find the endpoint for Viseu's plan sheets themselves (as opposed to the CRUS).
- **PCGT:** unreachable (timeouts).
- **Engineering note:** Python's `urllib` (uv Python) fails TLS verification on `servicos.dgterritorio.pt` ("unable to get local issuer certificate"); curl, using the macOS trust store, succeeds. A pipeline step should call curl or point Python at the system CA bundle, never disable verification. The WFS also rejects `bbox=…,urn:ogc:def:crs:EPSG::3763` ("GetCSFForEPSG: Invalid inputs"); `bbox=…,EPSG:3763` works.

## 6. Regulamento rules for a house on solo rústico

The rules below are quoted and cited, not interpreted, from the 2023 republication (Aviso 5793/2023) unless marked 2013. Table rows are given in the 2013 column order, because 2023 prints the headers as "…".

**Espaços Agrícolas, art. 42.º**
- 42.º/2 lists the permitted building types "sem prejuízo dos condicionalismos … decorrentes da RAN ou da REN". The list is a) "Edificação para habitação do agricultor"; b) reabilitação; c) agricultural support; d) TER/TH tourism; e) equipamentos.
- 42.º/3 table, row a), in the 2013 column order (dimensão mínima da parcela m² | altura máx. plano lateral | pisos acima | pisos abaixo | área de construção máx. m² | índice de ocupação | índice de impermeabilização %): **40.000 | – | 2 | 1 | 450 | – | 4,5**.
- In 2013 the same row (a1, "agricultor ou proprietário da exploração") required 20 000 m². The 2013 table also had a2/a3 rows for "habitação unifamiliar": 2 500 m² inside UIIP I/II, 30 000 m² outside. The 2023 list in 42.º/2 has no such use, and notes (4)–(6) are "Revogado".
- How the 2023 table's six "…" rows map to the 2013 rows is **unclear**.

**Espaços Florestais, art. 43.º/6:** in zones of the Carta de Perigosidade with high or very high fire risk, outside consolidated built-up areas, "é proibida a construção de edificações para habitação, comércio, serviços e indústria", except for situations recognised as of municipal interest under art. 16.º/11 of DL 124/2006 (the article's own citation).

**Espaços Florestais de Produção, arts. 45.º–46.º**
- 45.º a) "Edificação para habitação de agricultor".
- 46.º table, row a), in the 2013 column order (dimensão mínima | altura máx. plano lateral | pisos acima | pisos abaixo | índice de utilização | área de construção máx. m² | índice de impermeabilização % | taxa de arborização %): **40.000 | – | 2 | 1 | 0,025 | 500 ⁽¹⁾ | 5/7,5 ⁽²⁾ | 30**. 2013 had 20 000 m².
- Notes (1) and (2) are "…", meaning unchanged from 2013. In 2013, (1) counts annexes up to 2,80 m high and (2) varies with the need for fuel-management strips.

**Espaços Florestais de Conservação, art. 48.º:** its uses list includes d) "Ampliações de habitações unifamiliar legalmente existentes". I found no new-house use in the list.

**Aglomerados Rurais, arts. 58.º–59.º:** 58.º/1 a) "Habitações". The 59.º/1 table, for Habitação: índice de construção **0,50**, **2** pisos, annexes included.

**Áreas de Edificação Dispersa, arts. 60.º-A and 61.º:**
- 60.º-A/1 b): at most "1 fogo, 1 atividade compatível e os respetivos anexos" per prédio.
- 61.º/1: a destaque needs a frontage on an existing serviced public road "≥ 20 m", and an area ≥ 0,5 ha (public water + sewer), ≥ 1 ha (water only) or ≥ 2,5 ha (neither).
- 61.º/2: building rights of 10 / 7 / 4 m² ac per metre of frontage, depending on networks. 2 e): 250 m² ac for prédios legally constituted before the PDM, with frontage ≥ 15 m and area ≥ 1.000 / 2.000 / 5.000 m².
- 61.º/3: setbacks ≥ 3 m; façade height ≤ 6,5 m.
- Render of these articles: `.artifacts/viseu/aviso5793_p541-113.png`.

**General:** art. 29.º-C (no risk, functional, environmental or landscape harm) applies to any compatible use.

**Who may build:** the rural categories above say "agricultor". The regulamento does **not** define the term; I searched the whole republication, including the art. 5.º definitions.

## 7. PIP (pedido de informação prévia) at CM Viseu

- **Form:** the national model "Anexo I — Requerimento de licença, comunicação prévia ou pedido de informação prévia" (Portaria 320/2026/1), section 6 "Pedido de informação prévia (PIP)". The câmara's page says the new models apply from 2026-10-01, together with DL 108/2026's changes to the RJUE. I did not verify the Portaria in DR.
- **Required documents** (Anexo V):
  - Section I, a PIP under art. 14(1) RJUE: the access code of the certidão permanente (or a negative certificate) plus the caderneta predial; a planta de localização at 1:1 000, or one supplied by the câmara; a memória descritiva; optional drawings at 1:200.
  - Item 24, a PIP under art. 14(2) for building works: a full architecture project plus the other listed items.
- **Online or in person:** I found no online portal on cm-viseu.pt. Norma CMV 01 (2024), point 9: until the "Plataforma Eletrónica dos Procedimentos Urbanísticos" exists, files go "preferencialmente, por via eletrónica" to urbanismo@cmviseu.pt, and exceptionally in person. Point 12: files over 5 MB go by WeTransfer. Separately, the PDM desk is open Tuesdays 14:00–16:00 and Fridays 9:30–12:00, by appointment via 232 427 427 ("Novo PDM" page).
- **Fees:** RTUNA (Regulamento n.º 1290/2024, DR 216, II, 2024-11-07), Anexo I, **Quadro IX**, table "ANO 2025":

| Item | Fee |
|---|---|
| 2: PIP, art. 14(1), building, demolition and other works | **55,82 €** |
| 2.1: declaration that the PIP still holds | 54,98 € |
| 4: PIP, art. 14(2), building works | **572,57 €** |
| 4.1: declaration that the PIP still holds | 194,30 € |
| 1 / 3: PIP for loteamento or urbanização, art. 14(1) / (2) | 112,28 € / 572,57 € |

- RTUNA art. 3.º/4 updates the amounts every year by inflation. **No 2026 table was found** on the câmara's fee page, so the 2026 amounts are **unclear**.
- There is also a separate "Pedido de Informação Simples" form with its own instruction rules ("Outros formulários municipais"). It is a different procedure from the PIP.

## 8. Point tests

Five points: two from the brief's set (city, rural), one more rural point, and one point inside each of RAN and REN. The REN and RAN points were chosen as interior points of one polygon each, taken from the câmara's own layer. Raw responses are in `data/manual/viseu/identify/` (câmara) and `identify/dgt/` (DGT); summaries are in `summary.txt` and `ren_wms_summary.txt`. The câmara queries used `identify` (`tolerance=0`); DGT CRUS and RAN used WFS `GetFeature` with a 2 m bbox; DGT REN used WMS `GetFeatureInfo`.

| Point (lat, lon), parish from layer 0 | Câmara B1 | Câmara REN | Câmara RAN | Câmara C4 hazard | DGT CRUS | DGT RAN | DGT REN |
|---|---|---|---|---|---|---|---|
| P1 Rossio, city (40.6573, −7.9139), Viseu | Verde Público (V1) | — | — | Sem Perigosidade | Solo Urbano – Espaço Verde público | — | — (the Tipologias layer timed out at 90 s) |
| P2 rural north (40.7425, −7.8820), Lordosa | Áreas de Edificação Dispersa | — | — | Sem Perigosidade | Solo Rústico – Áreas de edificação dispersa | — | — |
| P3 rural south (40.5850, −7.9570), Silgueiros | Espaços Florestais de Produção | — | — | Baixa | Solo Rústico – Espaços florestais de produção | — | — |
| P4 in RAN (40.56649, −7.941239), Silgueiros | Espaços Agrícolas | Áreas de Máxima Infiltração | RAN | Baixa | Solo Rústico – Espaços agrícolas | RAN (DATA 2025-07-03) | REN em vigor (Aviso 165/2021) |
| P5 in REN (40.756899, −7.857246), **Calde (PNCT)** | Espaços de equipamentos, infraestruturas… | Máxima Infiltração + Zonas Ameaçadas pelas Cheias | RAN | Muito Baixa | Solo Rústico – Espaços destinados a equipamentos… | RAN | REN em vigor (Aviso 165/2021) |

At P2 and P5 the câmara's B9 service also returns "Zona de Proteção ao Aeródromo". C1 and C5 returned nothing at any point. At every point, the DGT CRUS agrees with the câmara's B1, and the DGT RAN and REN agree with the câmara's presence or absence. The DGT REN layer gives the legal act but **no REN typology**: the "Tipologias" layer returned the same `REN_em_Vigor` feature.

Raw excerpts (geometry cut):

```json
// câmara identify, P1, PO_B1 layer 41
{"layerId": 41, "layerName": "Verde Público",
 "attributes": {"ESPECIFICA": "Verde Público", "ETIQUETA": "V1", "s_planta": "B1",
  "FONTE_INF": "Null", "DATA_INF": "Null", "last_edited_date": "16/02/2023 11:36:50"}}
```

```xml
<!-- DGT CRUS WFS, P2 -->
<gmgml:CRUS_Viseu_V gml:id="CRUS_Viseu_V.330049"><gmgml:DTCC>1823</gmgml:DTCC>
<gmgml:Classe>Solo Rústico</gmgml:Classe><gmgml:Categoria>Área de Edificação Dispersa</gmgml:Categoria>
<gmgml:Designacao_PlantaOrdenamento>Solo Rústico – Áreas de edificação dispersa</gmgml:Designacao_PlantaOrdenamento>
<gmgml:Escala_PlantaOrdenamento>1/25000</gmgml:Escala_PlantaOrdenamento>
<gmgml:Data_PublicacaoPDM>2023-03-17T00:00:00</gmgml:Data_PublicacaoPDM><gmgml:Fonte>CM - Vectorial e Raster</gmgml:Fonte>
```

```xml
<!-- DGT REN WMS GetFeatureInfo, P4 -->
<Layer Name="REN_em_Vigor"><Attribute Name="DTCC">1823</Attribute><Attribute Name="CONCELHO">VISEU</Attribute>
<Attribute Name="DINAMICA">Alteração</Attribute><Attribute Name="DESIGNACAO">DELIMITAÇÃO DA REN DO CONCELHO - 1ª ALTERAÇÃO</Attribute>
<Attribute Name="SERV_LEI">AVISO 165/2021</Attribute><Attribute Name="SERV_HIPERLINK">https://dre.pt/application/file/a/153025192</Attribute>
<Attribute Name="GEOMETRIA_RIGOR">1/25000</Attribute><Attribute Name="GEOMETRIA_DATA">14/11/2022</Attribute></Layer>
```

What these answers say: each gives the PDM land category, or the presence of RAN or REN, at the point. None of them says whether a house is allowed. That depends on the articles in 6, on plot area and frontage, on who the applicant is, and on the RAN and REN regimes, and only a PIP answers it.

## What it would take for every PNCT concelho

Based on what I found for Viseu:

1. **Nationwide and automatable with one integration:** DGT **CRUS**, SRUP **RAN** and SRUP **REN**.
   - CRUS: a dados.gov.pt search finds **240 CRUS datasets**. Matching titles to the 185 PNCT concelhos gives **159 with a CRUS service**. 26 had no match: Abrantes, Aljustrel, Alvaiázere, Baião, Beja, Belmonte, Estremoz, Fornos de Algodres, Gavião, Idanha-a-Nova, Manteigas, Miranda do Corvo, Mirandela, Murça, Penacova, Penedono, Santa Marta de Penaguião, Soure, Sátão, Tarouca, Tomar, Tábua, Valença, Viana do Castelo, Águeda, Évora. Some of these misses may be search-paging or naming gaps; I did not verify them one by one.
   - RAN and REN are single national layers.
   - Work: a bulk fetch through the WFS, or per-point queries; both resemble `fetch_protected.py`. Add a date per concelho and a "not covered" state. REN depends on the WFS coming back (or on WMS GetFeatureInfo at ~5–90 s a point, which is too slow for live use). Estimate: **2–4 days** for the pipeline, tests and UI, once the licence question is settled with DGT.
2. **The PDM constraint sheets beyond REN and RAN** (servidões, the PDM's own wildfire map, heritage, flood zones): each câmara is different. Viseu happens to run a public ArcGIS REST server. Other câmaras may have nothing, a WMS only, or raster PDFs only, like Viseu's own Condicionantes sheets. Each one needs a probe like this one plus a licence question. Estimate: **0.5–1 day per concelho** just to classify, × 185 ≈ **4–8 person-weeks**. Many will end up as "link only".
3. **Rules text:** every PDM's regulamento is different, and Viseu shows that even the DR republication can be incomplete. Turning rules into data is not realistic. Curated per-category article links are possible at about **1–2 h per concelho**, but must be checked for each new amendment. A per-concelho "PDM in force" link (the CCDR/DGT list) is cheap. `concelhos.json` already has `snit_url`, and `camaras.csv` already holds a verified PDM link.
4. **PIP:** forms are national (Portaria 320/2026/1), but submission channels and fees (each câmara's own fee regulation) differ. Curated links at about **0.5 h per concelho**, plus a yearly re-check of the fees.

**Suggested order:** CRUS + RAN first, labelled as "PDM land class" and "RAN", each with source, date and a "this is not a building permit" note. REN once the WFS is back. Per-concelho links to the PDM page and the PIP desk. No rule interpretation.

## Open points

- Aviso 3576/2020 (2nd material correction): content not read; DR link not found.
- The DGT RAN `DATA 2025-07-03` / `DINÂMICA Alteração` for Viseu: no matching act found.
- Whether the câmara's REN and B1 edits after the publication (to 2024-08) change anything against the published sheets.
- How the 2023 art. 42.º table's "…" rows map to the 2013 rows.
- DGT licence: CC BY 4.0 is now explicit in SNIG, but the "consulta e visualização / interdita a comercialização" clause remains. Worth a written DGT answer, and a re-check of the REN entry in `scripts/landcheck_config.BLOCKED` (not changed here).
- RTUNA 2026 fee table: not found.
- PCGT unreachable; SNIT per-plan WMS endpoint for Viseu not resolved.
