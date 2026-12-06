// The paid parish report: layout only. Every string and number arrives already localized and
// formatted in sys.inputs.data (JSON, built by scripts/build_reports.py `view()`); strings inserted
// with #v are shown as plain text, never parsed as markup.
#let d = json(bytes(sys.inputs.data))

#let teal = rgb("#0f8a7e")
#let ink = rgb("#111827")
#let muted = rgb("#5b6b73")
#let rule = rgb("#d5dbe1")
#let soft = rgb("#f3f5f7")
#let status-color = (pnct: teal, not_pnct: rgb("#64748b"), disputed: rgb("#a16207"))

#set document(title: d.title + " — " + d.freguesia, author: "pnct.singledev.eu")
#set text(font: "Noto Sans", size: 9.5pt, lang: d.lang, region: if d.lang == "pt" { "PT" } else { "GB" }, fill: ink)
#set par(justify: false, leading: 0.6em)
// No line break inside a hyphenated name (Albergaria-a-Velha, Riba-Ul, d'El-Rei, in titles, tables and
// sentences alike): each run that starts with a capital is boxed. Every hyphenated parish, concelho and
// facility name has one; lower-case words (aplicam-se) and URLs are left alone, which keeps the PDFs
// small (boxing every hyphenated run cost ~6% in size). A box rather than U+2011, which Noto Sans has
// but which copies out of the PDF as U+2011, not as the hyphen of the real name.
#show regex("\p{Lu}\p{L}*(?:-\p{L}+)+"): it => box(it)
#set page(
  paper: "a4",
  margin: (x: 18mm, top: 18mm, bottom: 20mm),
  footer: context [
    #set text(size: 7.5pt, fill: muted)
    #d.footer #h(1fr) #d.page_word #counter(page).display() #d.of_word #counter(page).final().first()
  ],
)
#show link: set text(fill: teal)
#show heading.where(level: 1): it => block(above: 1.4em, below: 0.7em)[
  #set text(size: 14pt, weight: "bold", fill: teal)
  #it.body
  #v(-0.5em)
  #line(length: 100%, stroke: 0.6pt + rule)
]
#show heading.where(level: 2): it => block(above: 1.1em, below: 0.5em, text(size: 10.5pt, weight: "bold", it.body))

#let note(body) = text(size: 8pt, fill: muted, body)
#let dash(reason) = [— #text(fill: muted, size: 8.5pt, "(" + reason + ")")]
#let facts(rows) = table(
  columns: (auto, 1fr),
  stroke: none,
  inset: (x: 0pt, y: 3pt),
  column-gutter: 10pt,
  ..rows.map(r => (text(fill: muted, r.at(0)), r.at(1))).flatten(),
)
#let datatable(columns, header, rows) = table(
  columns: columns,
  stroke: (x, y) => if y == 0 { (bottom: 0.6pt + rule) } else { (bottom: 0.3pt + rule) },
  inset: (x: 4pt, y: 4pt),
  fill: (x, y) => if y == 0 { soft },
  table.header(..header.map(h => text(weight: "bold", size: 8.5pt, h))),
  ..rows.flatten(),
)

// ---------------------------------------------------------------------------------------------
// Title
// ---------------------------------------------------------------------------------------------
#text(size: 8.5pt, fill: muted, upper(d.kicker) + " · " + d.title)
#v(-0.3em)
#text(size: 20pt, weight: "bold", d.freguesia)
#v(-0.4em)
#text(size: 10pt, fill: muted, d.subtitle)
#v(0.2em)
#box(fill: status-color.at(d.status.kind), inset: (x: 7pt, y: 3pt), radius: 3pt, text(fill: white, weight: "bold", size: 9pt, d.status.label))
#h(6pt) #note(d.cover_note) \
#note(d.other_lang)

= #d.s_summary
#grid(
  columns: (1fr, 1.15fr),
  column-gutter: 14pt,
  [
    #facts(d.facts)
    == #d.status.heading
    #strong(d.status.result) \
    #d.status.legal_line
    #if d.status.disputed_note != none [
      #block(fill: rgb("#fef6e7"), inset: 6pt, radius: 3pt, width: 100%)[
        #d.status.disputed_note \
        #note(d.status.sources_label + ": ")
        #for (i, s) in d.status.sources.enumerate() [#if i > 0 [ · ]#link(s.url, text(size: 8pt, s.label))]
      ]
    ]
  ],
  [
    #image(d.map.path, width: 100%)
    #note(d.map.caption) \
    #note(d.map.credit)
  ],
)

// ---------------------------------------------------------------------------------------------
// Land and risk
// ---------------------------------------------------------------------------------------------
= #d.s_land
== #d.land.hazard.heading
#d.land.hazard.lead
#if d.land.hazard.rows == none [
  #dash(d.land.hazard.missing)
] else [
  #datatable(
    (auto, 1fr, auto),
    (d.land.hazard.class_word, "", d.land.hazard.share_word),
    d.land.hazard.rows.map(r => (
      [#box(width: 8pt, height: 8pt, fill: rgb(r.color), stroke: 0.3pt + muted, baseline: 1pt) #h(4pt) #r.label],
      box(width: 100%, height: 7pt, fill: soft, place(left, box(width: r.pct * 1%, height: 7pt, fill: rgb(r.color)))),
      align(right, r.text),
    )),
  )
  #note(d.land.hazard.none_note)
]
#block(fill: soft, inset: 6pt, radius: 3pt, width: 100%, text(size: 8.5pt, d.land.hazard.note))

== #d.land.natura.heading
#facts(((d.land.natura.share_label, d.land.natura.share), (d.land.natura.sites_label, d.land.natura.sites)))

== #d.land.not_included_heading
#d.land.rnap

== #d.land.not_covered_heading
#for r in d.land.not_covered [- *#r.label*: #r.reason]

// ---------------------------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------------------------
= #d.s_services
#d.services.from \
#note(d.services.method)
#v(0.3em)
#datatable(
  (auto, 1fr, auto, auto),
  d.services.header,
  d.services.rows.map(r => (r.label, [#r.name #if r.where != "" [#note(" · " + r.where)]], align(right, r.drive), align(right, r.road))),
)
#note(d.services.note)

// ---------------------------------------------------------------------------------------------
// The concelho
// ---------------------------------------------------------------------------------------------
= #d.s_concelho
#d.concelho.lead
#v(0.2em)
#datatable(
  (1.6fr, auto, auto, 1.4fr),
  d.concelho.header,
  d.concelho.rows.map(r => (r.label, align(right, r.value), r.year, link(r.url, text(size: 7.5pt, r.source)))),
)

// ---------------------------------------------------------------------------------------------
// Before buying
// ---------------------------------------------------------------------------------------------
= #d.s_before
== #d.before.camara
#facts(d.before.contacts.map(c => (c.label, if c.url != none { link(c.url, c.value) } else { c.value })))
#d.before.pdm_status \
#note(d.before.as_of) \
#link(d.before.snit.url, d.before.snit.label)

== #d.before.links.heading
#note(d.before.links.lead)
#if d.before.links.items == none [
  #parbreak()
  #dash(d.before.links.missing)
] else [
  #for l in d.before.links.items [
    - #l.label: #link(l.url, l.open) #if l.note != none [#note(" " + l.note)]
  ]
]

== #d.before.checklist.heading
#note(d.before.checklist.lead)
#for g in d.before.checklist.groups [
  #block(above: 0.8em, below: 0.3em, text(weight: "bold", g.title))
  #list(marker: box(width: 7pt, height: 7pt, stroke: 0.5pt + muted, baseline: 0pt), ..g.items)
]

// ---------------------------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------------------------
= #d.s_sources
#datatable(
  (1.3fr, 1.5fr, auto),
  d.sources.header,
  d.sources.rows.map(r => (link(r.url, text(size: 8pt, r.data)), text(size: 8pt, r.edition), text(size: 8pt, r.licence))),
)
#v(0.4em)
#facts(d.sources.meta)

== #d.sources.attribution_heading
#for a in d.sources.attribution [#note(a) \ ]

== #d.sources.disclaimer_heading
#text(size: 8.5pt, d.sources.disclaimer)
