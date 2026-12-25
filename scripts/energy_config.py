"""Sources of the "Mining and energy" section: DGEG's register of mining areas, wind turbines and solar plants.

DGEG (Direção-Geral de Energia e Geologia) publishes them as open feature services under CC BY 4.0: the licence is in each
service's own capabilities (Fees) and on dados.gov.pt. The register says what is licensed, applied for or being published;
it doesn't say whether a mine is working. Quarries are not included (municipalities license many of them).
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "data/external/dgeg"  # gitignored (data/external/)
OUT = ROOT / "web/data/energy.json"
META_OUT = ROOT / "web/data/energy.meta.json"

SERVICES = "https://servergeo.dgeg.gov.pt/arcgis/services/Visualizadores"
LICENCE = "CC BY 4.0"
LICENCE_URL = "https://creativecommons.org/licenses/by/4.0/"
AUTHORS = "Direção-Geral de Energia e Geologia (DGEG)"


@dataclass(frozen=True)
class Source:
    key: str
    service: str
    type_name: str
    title: str
    page: str  # dados.gov.pt
    fields: tuple[str, ...]  # what is kept; the services also name people (technical directors), which is dropped on arrival


SOURCES = [
    Source("mining", "CMDP", "CMDP:Concessao_mineira", "Concessões Mineiras", "https://dados.gov.pt/pt/datasets/6543c38db801ee975665fca1/",
           ("N_Cadastro", "Denominação", "Situação_Atual", "Substância")),
    Source("prospecting", "PPDP", "ProspPesquisa:Prospeção_e_pesquisa_de_depósitos_minerais", "Prospeção e Pesquisa de Depósitos Minerais",
           "https://dados.gov.pt/pt/datasets/6543c38d28db2f479565fca4/", ("N_Cadastro", "Denominação", "Situação_Atual", "Substância")),
    Source("wind", "CE", "CE:Centrais_Eólicas", "Centrais Eólicas", "https://dados.gov.pt/pt/datasets/6543c38d72bf0d20fa65fca2/",
           ("Processo", "Denominação_Parque", "Licença_Produção", "Licença_Exploração")),
    Source("solar", "CS", "Visualizadores_CS:Centrais_Solares", "Centrais Solares", "https://dados.gov.pt/pt/datasets/6543c38dd776fc609a65fca4/",
           ("Processo", "Denominação_Parque", "Tipo_Central", "Sub-tipo_Instalação", "Licença_Produção", "Licença_Exploração")),
]

STATUS = {"Concedido": "granted", "Pedido": "applied", "EmPublicacao": "publishing", "Reservada": "reserved"}  # any other value stops the build
PRODUCTION = "LicProducao"  # every wind and solar record has it today; any other value stops the build (the texts say so)
# No LicExploracao is not "not built yet": farms that have run since 2008 lack it in the register.
OPERATING = "LicExploracao"
# Batteries, substations and turbines that DGEG lists among the solar plants are left out.
SOLAR_SUBTYPES = {"Solar fotovoltaico", "Solar fotovoltaico concentrado", "Solar termoeletrico", "UPAC"}

MIN_OVERLAP_M2 = 5_000  # half a hectare: below it, a border drawn slightly differently, not an area in the parish
