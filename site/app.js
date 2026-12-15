"use strict";

/* ------------------------------------------------------------------ texts */
const I18N = {
  nl: {
    tagline: "Defensienieuws in het kort",
    tab_news: "Nieuws & conflicten",
    tab_systems: "Wapensystemen",
    tab_countries: "Landen",
    tab_archive: "Archief",
    tab_situation: "Situatiebeeld",
    sit_title: "Situatiebeeld",
    sit_intro: "Nieuws en posts met een plaats (gekleurde stippen per bron), militaire vliegtuigen, brandhaarden, scheepvaart door zeestraten en officiële luchtruim- en zeewaarschuwingen binnen het gebied van elk conflict, elk uur bijgewerkt. Klik op een vliegtuig, brand, zeestraat of waarschuwing voor details en nieuws uit dezelfde omgeving.",
    sit_all: "Alle conflicten", sit_layers: "Lagen", sit_aircraft: "Vliegtuigen", sit_fires: "Brandhaarden", sit_only_key: "Alleen opvallend",
    sit_overview: "Activiteit per conflict", sit_notable: "Opvallend", sit_none: "Op dit moment niets opvallends in dit gebied.",
    sit_air_now: (n) => `${n} vliegtuig${n === 1 ? "" : "en"}`, sit_fire_now: (n) => `${n} brand${n === 1 ? "" : "en"} (24 u)`,
    sit_norm: (n) => `normaal ±${n}`, sit_above: "Boven normaal", sit_new_fires: (n) => `${n} nieuwe brandhaard${n === 1 ? "" : "en"}`,
    sit_baseline: "Normaalbeeld wordt nog opgebouwd", sit_back: "← Terug naar overzicht",
    sit_fires_off: "Brandhaarden staan nog uit: de NASA FIRMS-sleutel is nog niet ingesteld.",
    sit_fires_failed: "Brandhaarden konden dit uur niet worden opgehaald.",
    sit_air_failed: "Vliegtuigdata kon dit uur niet worden opgehaald.",
    sit_limits: "Je ziet alleen toestellen met hun transponder aan. Dat zijn vooral NAVO-toestellen; Russische, Iraanse en Chinese militaire vliegtuigen zie je zelden. Een brand is een warmtebron gezien vanuit een satelliet: dat kan een inslag zijn, maar ook een bosbrand, landbouw of industrie.",
    sit_attrib: "Bronnen", sit_snapshot: "Momentopname",
    role_tanker: "Tanker", role_awacs: "AWACS / vroegtijdige waarschuwing", role_isr: "Verkenning (ISR)", role_drone: "Drone", role_bomber: "Bommenwerper",
    role_fighter: "Jachtvliegtuig", role_helicopter: "Helikopter", role_transport: "Transport", role_other: "Overig",
    sit_fire: "Brandhaard", sit_detections: (n) => `${n} detectie${n === 1 ? "" : "s"}`, sit_frp: "Max. stralingsvermogen",
    sit_fire_new: "Nieuw: deze plek brandde de afgelopen 14 dagen (bijna) niet.", sit_fire_recurring: (n) => `Komt vaker voor: deze plek brandde op ${n} van de afgelopen 14 dagen.`,
    sit_seen: "Gezien", sit_alt: "Hoogte", sit_speed: "Snelheid", sit_ground: "op de grond", sit_operator: "Operator", sit_type: "Type", sit_callsign: "Roepnaam",
    sit_trail: (h) => `Spoor: posities van de afgelopen ${h} uur`,
    sit_related: "Mogelijke verbanden", sit_rel_news_near: "Nieuws uit dezelfde omgeving en dezelfde uren", sit_rel_news_conf: "Ander nieuws over dit conflict rond die tijd",
    sit_rel_field: "Veldposts rond die tijd", sit_rel_air: "Vliegtuigen in de buurt", sit_rel_fires: "Nieuwe brandhaarden in de buurt",
    sit_rel_none: "Geen nieuws of posts gevonden uit dezelfde omgeving en tijd.", sit_km: (n) => `${n} km`,
    sit_rel_note: "Een verband is een aanwijzing op basis van plaats en tijd, geen bevestiging.",
    sit_link: "Situatiebeeld (vliegtuigen, branden)",
    ptab_conf: "Conflict", ptab_sit: "Situatie", loading: "Laden…", sit_nozone: "Voor dit conflict is er (nog) geen situatiebeeld.",
    sit_nodata: "Er is nog geen situatiebeeld. Het eerste wordt bij de volgende uurlijkse update gemaakt.",
    sit_det_label: "Detecties", sit_new: "Nieuw", sit_pos: "Positie",
    sit_leg_all: "kleur = conflict; omcirkeld = tanker, AWACS, verkenning, drone of bommenwerper", sit_leg_new: "nieuwe brandhaard", sit_leg_old: "terugkerende brand",
    sit_in_conflict: "Conflict", sit_view_track: "Volg op airplanes.live ↗", sit_details: "Meer over dit toestel ↗",
    scroll_more: "↓ Scroll voor meer",
    active_conflicts: "Actieve conflicten",
    n_war: (n) => `${n} ${n === 1 ? "oorlog" : "oorlogen"}`, n_conflict: (n) => `${n} gewapende conflict${n === 1 ? "" : "en"}`,
    n_tension: (n) => `${n} spanning${n === 1 ? "" : "en"}`, n_review: (n) => `${n} in beoordeling`,
    pin_on: "Vastgezet: klik om los te maken", pin_off: "Klik om open te houden",
    theme_light: "Lichte kaart", theme_dark: "Donkere kaart",
    st_active: "Actief", st_ceasefire: "Staakt-het-vuren", st_dormant: "Slapend", st_frozen: "Bevroren", st_ended: "Beëindigd", st_review: "In beoordeling",
    review_note: "Automatisch gedetecteerd nieuw conflict. Wordt na 7 dagen definitief als het nieuws aanhoudt.",
    view_archive: "Archief en beëindigde conflicten →",
    losses_by_party: "Verliezen per partij", losses_of: "Verliezen:",
    ucdp_title: "Geschatte doden (UCDP)", ucdp_civ: "Burgers", ucdp_unknown: "Onbekend", ucdp_other: "Overige partijen", ucdp_total: "Totaal (beste schatting)",
    ucdp_month: "Geschatte doden per maand", ucdp_month_civ: "waarvan burgers",
    ucdp_note: (d) => `Wetenschappelijke schatting per gebeurtenis van het Uppsala Conflict Data Program; loopt enkele weken achter (bijgewerkt t/m ${d}). Telt geweld in de betrokken landen sinds de start van het conflict.`,
    period_since: (a, b) => `Periode: ${a} t/m ${b || "nu"} (opgeteld sinds het begin)`, period_on: (a) => `Stand op ${a}`,
    period_day: (a, b) => `+24 u = toename van ${a} op ${b}`,
    incidents: "Recente meldingen (losse incidenten)", incidents_note: "Aantallen per gebeurtenis uit nieuwsartikelen. Dit zijn geen totalen.",
    unknown: "Onbekend",
    no_figures: "Er zijn geen betrouwbare cijfers bekend voor deze partij.",
    kind_official: "Officieel", kind_confirmed: "Bevestigd", kind_estimated: "Schatting", kind_claim: "Claim",
    kind_tip_official: "Gepubliceerd door de eigen autoriteiten", kind_tip_confirmed: "Visueel bevestigd door onafhankelijke onderzoekers",
    kind_tip_estimated: "Schatting van een onafhankelijk onderzoeksinstituut", kind_tip_claim: "Claim van een partij of een cijfer uit een nieuwsartikel",
    according_to: "volgens",
    conflicting: "Cijfers van verschillende bronnen staan naast elkaar; ze kunnen elkaar tegenspreken.",
    whole_conflict: "Hele conflict",
    m_killed: "Doden", m_wounded: "Gewonden", m_casualties: "Doden en gewonden", m_captured: "Gevangen genomen",
    m_equipment: "Materieel (totaal)", m_tank: "Tanks", m_apc: "Pantservoertuigen", m_artillery: "Artillerie", m_aircraft: "Vliegtuigen",
    m_helicopter: "Helikopters", m_drone: "Drones", m_ship: "Schepen", m_air_defence: "Luchtverdediging", m_missile: "Raketten",
    stype_state: "Staatsmedia", "stype_state-funded": "Door de staat gefinancierd", stype_public: "Publieke omroep", stype_official: "Overheid / krijgsmacht",
    stype_tip_state: "Media onder controle van een staat; claims worden toegeschreven", "stype_tip_state-funded": "Door een overheid gefinancierd",
    stype_tip_public: "Publieke omroep", stype_tip_official: "Officiële bron van een overheid of krijgsmacht",
    field: "Uit het veld",
    field_intro: "Berichten van Bluesky, Telegram en Reddit, automatisch vergeleken met het nieuws. Dit zijn geen geverifieerde feiten: bekijk altijd het origineel.",
    v_official: "Officieel bevestigd", v_verified: "Onafhankelijk geverifieerd", v_partial: "Gedeeltelijk geverifieerd", v_unverified: "Onbevestigd", v_disputed: "Betwist of weerlegd",
    f_old_footage: "Mogelijk oude beelden", f_propaganda: "Mogelijk propaganda", f_duplicate: "Mogelijk dubbel",
    show_media: "Toon beeld", hide_media: "Verberg beeld", graphic_warn: "Waarschuwing: mogelijk schokkende beelden",
    view_original: "Bekijk origineel op", orig_text: "Originele tekst", video: "Video",
    archive_title: "Archief van conflicten",
    archive_intro: "Alle gevolgde conflicten, ook beëindigde, met status, tijdlijn en geschiedenis. De tijdlijn wordt dagelijks opgebouwd.",
    f_period: "Periode", f_region: "Regio", f_party: "Partij of land",
    per_all: "Alles", per_running: "Lopend", per_ended_1y: "Beëindigd, laatste jaar", per_ended: "Beëindigd",
    all_regions: "Alle regio's", party_ph: "bijv. Rusland, RSF, Israël…",
    timeline: "Tijdlijn (artikelen per dag)", no_timeline: "Nog geen tijdlijn: die wordt vanaf nu dagelijks opgebouwd.",
    history: "Statusgeschiedenis", ended_on: "Beëindigd op", outcome: "Uitkomst", agreement: "Akkoord",
    archive_empty: "Geen conflicten gevonden met deze filters.",
    aa_title: "Artikelarchief",
    aa_intro: "Alle artikelen die op de site hebben gestaan, per dag bewaard. De nieuwspagina toont alleen de nieuwste 500.",
    aa_7: "Laatste 7 dagen", aa_30: "Laatste 30 dagen", aa_all: "Alles", aa_conflict: "Conflict", aa_all_conf: "Alle conflicten",
    aa_search: "Zoeken in titels en samenvattingen", aa_count: (n, d) => `${n} artikelen uit ${d} dagen`,
    aa_empty: "Geen artikelen gevonden met deze filters.", aa_none: "Het archief wordt vanaf nu opgebouwd.", aa_loading: "Archief laden…",
    open_conflict: "Open conflict →", fighting_week: (n) => `${n} gevechtsmeldingen in 7 dagen`,
    world: "Wereldoverzicht",
    back_world: "← Terug naar wereldoverzicht",
    conflict_news: "Belangrijkste nieuws",
    pc_more: "Meer over dit conflict", pc_less: "Minder tonen", cn_more: (n) => `Meer conflictnieuws (${n})`, legend: "Legenda",
    conflicts: "Lopende conflicten",
    latest: "Alle nieuws",
    search: "Zoeken…",
    all: "Alles",
    more: "Meer laden",
    show_more: (n) => `Meer tonen (${n})`,
    show_less: "Minder tonen",
    related: "Gerelateerd (systemen in dit conflict)",
    read_more: "Lees meer",
    read_less: "Minder",
    read_at: "Lees het artikel bij",
    live_new: (n) => n === 1 ? "1 nieuw artikel" : `${n} nieuwe artikelen`,
    live_updated: "Bijgewerkt met nieuwe gegevens",
    live_situation: "Situatiebeeld bijgewerkt",
    updated: "Bijgewerkt",
    articles: (n) => `${n} artikel${n === 1 ? "" : "en"}`,
    latestLabel: "Laatste",
    empty: "Geen artikelen gevonden.",
    pick_conflict: "Kies een conflict op de kaart of in de lijst hieronder.",
    world_summary: (w, c, t) => `${w} oorlogen, ${c} gewapende conflicten en ${t} spanningsgebieden worden gevolgd.`,
    most_news: "Meeste nieuws (14 dagen)",
    origTitle: "Originele titel",
    lvl_war: "Oorlog", lvl_conflict: "Gewapend conflict", lvl_tension: "Spanning",
    since: "Sinds",
    duration: (y, m) => y ? `${y} jaar${m ? ` en ${m} mnd` : ""}` : `${m} maanden`,
    vs: "tegen",
    liveuamap: "Bekijk op liveuamap",
    systems_in: "Wapensystemen in dit conflict →",
    territory: "Bezet gebied (Oekraïne)",
    of_ukraine: "van Oekraïne",
    h24: "24 uur", d7: "7 dagen", d30: "30 dagen",
    since_invasion: (km, base) => `+${km} km² sinds 24 feb 2022 (t.o.v. ~${base} km² bezet vóór de invasie)`,
    map_occupied: "Bezet", map_gained: "Door Rusland ingenomen (7 d)", map_lost: "Door Oekraïne heroverd (7 d)",
    map_events: "Gemelde aanvallen/gevechten (7 d)",
    losses_ru: "Russische verliezen (claim Oekraïense Generale Staf)",
    losses_note: "Claims van één partij; vermoedelijk te hoog. Oekraïense verliezen worden niet dagelijks gepubliceerd.",
    confirmed: "Visueel bevestigde Russische verliezen (WarSpotting)",
    gaza_cas: "Slachtoffers in Gaza (ministerie van Gezondheid Gaza)",
    gaza_note: "Bron valt onder het door Hamas bestuurde ministerie; geen onderscheid tussen strijders en burgers.",
    killed: "Doden", injured: "Gewonden", children: "Kinderen gedood", women: "Vrouwen gedood",
    no_stats: "Voor dit conflict zijn geen betrouwbare, dagelijks bijgewerkte verliescijfers vrij beschikbaar.",
    total: "Totaal", day: "+24 u", as_of: "Peildatum", source: "Bron",
    cat_personnel: "Manschappen", cat_tank: "Tanks", cat_apc: "Pantservoertuigen", cat_artillery: "Artillerie",
    cat_mrl: "Raketwerpers", cat_air_defence: "Luchtverdediging", cat_aircraft: "Vliegtuigen",
    cat_helicopter: "Helikopters", cat_drone: "Drones", cat_ship: "Schepen en boten", cat_submarine: "Onderzeeërs",
    cat_cruise_missile: "Kruisraketten", cat_vehicle: "Voertuigen en brandstoftanks",
    cat_ground_robot: "Onbemande grondvoertuigen", cat_special: "Speciaal materieel",
    systems_title: "Wapensystemen",
    systems_intro: "Alle wapensystemen uit de catalogus, van tanks tot onderzeeërs. Filter eventueel op een conflict om alleen de systemen te zien die daar worden ingezet. Klik op een systeem voor details.",
    all_conflicts: "Alle conflicten",
    sys_all: "Alle systemen", sys_filter: "Filter op conflict:", sys_in_conf: (n, c) => `${n} ${n === 1 ? "systeem" : "systemen"} in ${c}`, sys_clear: "× Filter wissen",
    sys_conf_list: "Wapensystemen in dit conflict", sys_more: (n) => `+${n} meer`,
    used_by: "Ingezet door",
    no_systems: "Geen systemen gevonden.",
    sys_search: "Zoek op naam, fabrikant, land of type…", sys_found: (n, all) => `${n} van ${all} systemen gevonden`, sys_q_clear: "× Zoekopdracht wissen",
    back_systems: "← Alle wapensystemen",
    origin: "Herkomst", manufacturer: "Fabrikant", in_service: "In dienst",
    role: "Toepassing", specs: "Kerngegevens", subsystems: "Subsystemen",
    strengths: "Sterke punten", weaknesses: "Zwakke punten",
    operators: "Gebruikers", former: "Voormalige gebruikers", ordered: "Besteld of goedgekeurd",
    wd_facts: "Wikidata", wd_service_entry: "In dienst sinds", wd_produced: "Aantal gebouwd", wd_mass: "Gewicht", wd_length: "Lengte",
    wd_wingspan: "Spanwijdte", wd_speed: "Snelheid", wd_range: "Bereik", wd_manufacturer: "Fabrikant", wd_op_note: "Gebruikers zonder aantal komen uit Wikidata.",
    in_conflicts: "In conflicten", recent_news: "Recent nieuws",
    no_detail: "De uitgebreide systeemkaart wordt nog gemaakt.",
    photo: "Foto", card_source: "Bron: Wikipedia (CC BY-SA), samengevat met AI en kan fouten bevatten.",
    quantity_note: "Aantallen zijn zoals vermeld op Wikipedia, met peiljaar; vaak geschat of verouderd.",
    grp_sensors: "Sensoren", grp_weapons: "Bewapening", grp_protection: "Bescherming",
    grp_communications: "Communicatie", grp_propulsion: "Aandrijving", grp_other: "Overig",
    disclaimer: "Samenvattingen en vertalingen worden automatisch gemaakt en kunnen fouten bevatten. Lees altijd de bron. Cijfers komen van de genoemde bronnen en zijn niet onafhankelijk geverifieerd.",
    sources: "Nieuwsbronnen",
    github: "Broncode op GitHub",
    ago: (m) => m < 60 ? `${m} min geleden` : m < 1440 ? `${Math.round(m / 60)} uur geleden` : `${Math.round(m / 1440)} d geleden`,
    loadError: "Nieuws kon niet worden geladen.",
  },
  en: {
    tagline: "Defence news in brief",
    tab_news: "News & conflicts",
    tab_systems: "Weapon systems",
    tab_countries: "Countries",
    tab_archive: "Archive",
    tab_situation: "Situation",
    sit_title: "Situation picture",
    sit_intro: "News and posts with a place (coloured dots per source), military aircraft, fires, shipping through chokepoints and official airspace and sea warnings inside each conflict's area, updated every hour. Click an aircraft, fire, chokepoint or warning for details and news from the same area.",
    sit_all: "All conflicts", sit_layers: "Layers", sit_aircraft: "Aircraft", sit_fires: "Fires", sit_only_key: "Notable only",
    sit_overview: "Activity per conflict", sit_notable: "Notable", sit_none: "Nothing notable in this area right now.",
    sit_air_now: (n) => `${n} aircraft`, sit_fire_now: (n) => `${n} fire${n === 1 ? "" : "s"} (24 h)`,
    sit_norm: (n) => `normal ±${n}`, sit_above: "Above normal", sit_new_fires: (n) => `${n} new fire spot${n === 1 ? "" : "s"}`,
    sit_baseline: "Baseline still being built", sit_back: "← Back to overview",
    sit_fires_off: "Fires are off for now: the NASA FIRMS key has not been set yet.",
    sit_fires_failed: "Fires could not be fetched this hour.",
    sit_air_failed: "Aircraft data could not be fetched this hour.",
    sit_limits: "Only aircraft with their transponder on are visible. These are mostly NATO aircraft; Russian, Iranian and Chinese military aircraft rarely show. A fire is a heat source seen from a satellite: it can be a strike, but also a wildfire, farming or industry.",
    sit_attrib: "Sources", sit_snapshot: "Snapshot",
    role_tanker: "Tanker", role_awacs: "AWACS / early warning", role_isr: "Reconnaissance (ISR)", role_drone: "Drone", role_bomber: "Bomber",
    role_fighter: "Fighter", role_helicopter: "Helicopter", role_transport: "Transport", role_other: "Other",
    sit_fire: "Fire", sit_detections: (n) => `${n} detection${n === 1 ? "" : "s"}`, sit_frp: "Max. radiative power",
    sit_fire_new: "New: this spot (almost) did not burn in the past 14 days.", sit_fire_recurring: (n) => `Recurring: this spot burned on ${n} of the past 14 days.`,
    sit_seen: "Seen", sit_alt: "Altitude", sit_speed: "Speed", sit_ground: "on the ground", sit_operator: "Operator", sit_type: "Type", sit_callsign: "Callsign",
    sit_trail: (h) => `Track: positions over the past ${h} hours`,
    sit_related: "Possible links", sit_rel_news_near: "News from the same area and hours", sit_rel_news_conf: "Other news on this conflict around that time",
    sit_rel_field: "Field posts around that time", sit_rel_air: "Aircraft nearby", sit_rel_fires: "New fires nearby",
    sit_rel_none: "No news or posts found from the same area and time.", sit_km: (n) => `${n} km`,
    sit_rel_note: "A link is a hint based on place and time, not a confirmation.",
    sit_link: "Situation (aircraft, fires)",
    ptab_conf: "Conflict", ptab_sit: "Situation", loading: "Loading…", sit_nozone: "There is no situation picture for this conflict (yet).",
    sit_nodata: "No situation picture yet. The first one is made at the next hourly update.",
    sit_det_label: "Detections", sit_new: "New", sit_pos: "Position",
    sit_leg_all: "colour = conflict; circled = tanker, AWACS, reconnaissance, drone or bomber", sit_leg_new: "new fire spot", sit_leg_old: "recurring fire",
    sit_in_conflict: "Conflict", sit_view_track: "Track on airplanes.live ↗", sit_details: "More about this aircraft ↗",
    scroll_more: "↓ Scroll for more",
    active_conflicts: "Active conflicts",
    n_war: (n) => `${n} war${n === 1 ? "" : "s"}`, n_conflict: (n) => `${n} armed conflict${n === 1 ? "" : "s"}`,
    n_tension: (n) => `${n} area${n === 1 ? "" : "s"} of tension`, n_review: (n) => `${n} in review`,
    pin_on: "Pinned: click to unpin", pin_off: "Click to keep open",
    theme_light: "Light map", theme_dark: "Dark map",
    st_active: "Active", st_ceasefire: "Ceasefire", st_dormant: "Dormant", st_frozen: "Frozen", st_ended: "Ended", st_review: "In review",
    review_note: "Automatically detected new conflict. Becomes permanent after 7 days if the news continues.",
    view_archive: "Archive and ended conflicts →",
    losses_by_party: "Losses per party", losses_of: "Losses:",
    ucdp_title: "Estimated deaths (UCDP)", ucdp_civ: "Civilians", ucdp_unknown: "Unknown", ucdp_other: "Other parties", ucdp_total: "Total (best estimate)",
    ucdp_month: "Estimated deaths per month", ucdp_month_civ: "of which civilians",
    ucdp_note: (d) => `Research estimate per event by the Uppsala Conflict Data Program; runs a few weeks behind (updated to ${d}). Counts violence in the countries involved since the conflict started.`,
    period_since: (a, b) => `Period: ${a} to ${b || "now"} (cumulative since the start)`, period_on: (a) => `As of ${a}`,
    period_day: (a, b) => `+24 h = increase from ${a} to ${b}`,
    incidents: "Recent reports (single incidents)", incidents_note: "Numbers per event from news articles. These are not totals.",
    unknown: "Unknown",
    no_figures: "No reliable figures are known for this party.",
    kind_official: "Official", kind_confirmed: "Confirmed", kind_estimated: "Estimate", kind_claim: "Claim",
    kind_tip_official: "Published by the own authorities", kind_tip_confirmed: "Visually confirmed by independent researchers",
    kind_tip_estimated: "Estimate by an independent research institute", kind_tip_claim: "Claim by a party or a figure quoted in a news article",
    according_to: "according to",
    conflicting: "Figures from different sources are shown side by side; they may contradict each other.",
    whole_conflict: "Whole conflict",
    m_killed: "Killed", m_wounded: "Wounded", m_casualties: "Killed and wounded", m_captured: "Captured",
    m_equipment: "Equipment (total)", m_tank: "Tanks", m_apc: "Armoured vehicles", m_artillery: "Artillery", m_aircraft: "Aircraft",
    m_helicopter: "Helicopters", m_drone: "Drones", m_ship: "Ships", m_air_defence: "Air defence", m_missile: "Missiles",
    stype_state: "State media", "stype_state-funded": "State-funded", stype_public: "Public broadcaster", stype_official: "Government / military",
    stype_tip_state: "Media controlled by a state; claims are attributed", "stype_tip_state-funded": "Funded by a government",
    stype_tip_public: "Public broadcaster", stype_tip_official: "Official government or military source",
    field: "From the field",
    field_intro: "Posts from Bluesky, Telegram and Reddit, automatically compared with the news. These are not verified facts: always check the original.",
    v_official: "Officially confirmed", v_verified: "Independently verified", v_partial: "Partly verified", v_unverified: "Unconfirmed", v_disputed: "Disputed or refuted",
    f_old_footage: "Possibly old footage", f_propaganda: "Possibly propaganda", f_duplicate: "Possible duplicate",
    show_media: "Show image", hide_media: "Hide image", graphic_warn: "Warning: possibly graphic images",
    view_original: "View original on", orig_text: "Original text", video: "Video",
    archive_title: "Conflict archive",
    archive_intro: "All tracked conflicts, including ended ones, with status, timeline and history. The timeline is built up daily.",
    f_period: "Period", f_region: "Region", f_party: "Party or country",
    per_all: "All", per_running: "Ongoing", per_ended_1y: "Ended, last year", per_ended: "Ended",
    all_regions: "All regions", party_ph: "e.g. Russia, RSF, Israel…",
    timeline: "Timeline (articles per day)", no_timeline: "No timeline yet: it is built up daily from now on.",
    history: "Status history", ended_on: "Ended on", outcome: "Outcome", agreement: "Agreement",
    archive_empty: "No conflicts match these filters.",
    aa_title: "Article archive",
    aa_intro: "Every article that has been on the site, kept per day. The news page only shows the newest 500.",
    aa_7: "Last 7 days", aa_30: "Last 30 days", aa_all: "All", aa_conflict: "Conflict", aa_all_conf: "All conflicts",
    aa_search: "Search titles and summaries", aa_count: (n, d) => `${n} articles from ${d} days`,
    aa_empty: "No articles match these filters.", aa_none: "The archive is built up from now on.", aa_loading: "Loading archive…",
    open_conflict: "Open conflict →", fighting_week: (n) => `${n} fighting reports in 7 days`,
    world: "World overview",
    back_world: "← Back to world overview",
    conflict_news: "Top news",
    pc_more: "More on this conflict", pc_less: "Show less", cn_more: (n) => `More conflict news (${n})`, legend: "Legend",
    conflicts: "Ongoing conflicts",
    latest: "All news",
    search: "Search…",
    all: "All",
    more: "Load more",
    show_more: (n) => `Show more (${n})`,
    show_less: "Show less",
    related: "Related (systems in this conflict)",
    read_more: "Read more",
    read_less: "Less",
    read_at: "Read the article at",
    live_new: (n) => n === 1 ? "1 new article" : `${n} new articles`,
    live_updated: "Updated with new data",
    live_situation: "Situation picture updated",
    updated: "Updated",
    articles: (n) => `${n} article${n === 1 ? "" : "s"}`,
    latestLabel: "Latest",
    empty: "No articles found.",
    pick_conflict: "Pick a conflict on the map or in the list below.",
    world_summary: (w, c, t) => `Tracking ${w} wars, ${c} armed conflicts and ${t} areas of tension.`,
    most_news: "Most news (14 days)",
    origTitle: "Original title",
    lvl_war: "War", lvl_conflict: "Armed conflict", lvl_tension: "Tension",
    since: "Since",
    duration: (y, m) => y ? `${y} yr${m ? ` ${m} mo` : ""}` : `${m} months`,
    vs: "vs",
    liveuamap: "View on liveuamap",
    systems_in: "Weapon systems in this conflict →",
    territory: "Occupied territory (Ukraine)",
    of_ukraine: "of Ukraine",
    h24: "24 hours", d7: "7 days", d30: "30 days",
    since_invasion: (km, base) => `+${km} km² since 24 Feb 2022 (vs ~${base} km² occupied before the invasion)`,
    map_occupied: "Occupied", map_gained: "Taken by Russia (7 d)", map_lost: "Retaken by Ukraine (7 d)",
    map_events: "Reported strikes/fighting (7 d)",
    losses_ru: "Russian losses (claimed by Ukraine's General Staff)",
    losses_note: "One side's claims; likely too high. Ukrainian losses are not published daily.",
    confirmed: "Visually confirmed Russian losses (WarSpotting)",
    gaza_cas: "Casualties in Gaza (Gaza Ministry of Health)",
    gaza_note: "Source is the Hamas-run health ministry; no distinction between fighters and civilians.",
    killed: "Killed", injured: "Injured", children: "Children killed", women: "Women killed",
    no_stats: "No reliable, daily updated casualty figures are freely available for this conflict.",
    total: "Total", day: "+24 h", as_of: "As of", source: "Source",
    cat_personnel: "Personnel", cat_tank: "Tanks", cat_apc: "Armoured vehicles", cat_artillery: "Artillery",
    cat_mrl: "Rocket launchers", cat_air_defence: "Air defence", cat_aircraft: "Aircraft",
    cat_helicopter: "Helicopters", cat_drone: "Drones", cat_ship: "Ships and boats", cat_submarine: "Submarines",
    cat_cruise_missile: "Cruise missiles", cat_vehicle: "Vehicles and fuel tanks",
    cat_ground_robot: "Unmanned ground vehicles", cat_special: "Special equipment",
    systems_title: "Weapon systems",
    systems_intro: "All weapon systems in the catalogue, from tanks to submarines. Optionally filter on a conflict to see only the systems used there. Click a system for details.",
    all_conflicts: "All conflicts",
    sys_all: "All systems", sys_filter: "Filter by conflict:", sys_in_conf: (n, c) => `${n} ${n === 1 ? "system" : "systems"} in ${c}`, sys_clear: "× Clear filter",
    sys_conf_list: "Weapon systems in this conflict", sys_more: (n) => `+${n} more`,
    used_by: "Used by",
    no_systems: "No systems found.",
    sys_search: "Search by name, manufacturer, country or type…", sys_found: (n, all) => `${n} of ${all} systems found`, sys_q_clear: "× Clear search",
    back_systems: "← All weapon systems",
    origin: "Origin", manufacturer: "Manufacturer", in_service: "In service",
    role: "Role", specs: "Key data", subsystems: "Subsystems",
    strengths: "Strengths", weaknesses: "Weaknesses",
    operators: "Operators", former: "Former operators", ordered: "Ordered or approved",
    wd_facts: "Wikidata", wd_service_entry: "In service since", wd_produced: "Number built", wd_mass: "Mass", wd_length: "Length",
    wd_wingspan: "Wingspan", wd_speed: "Speed", wd_range: "Range", wd_manufacturer: "Manufacturer", wd_op_note: "Operators without a number come from Wikidata.",
    in_conflicts: "In conflicts", recent_news: "Recent news",
    no_detail: "The full system card is still being prepared.",
    photo: "Photo", card_source: "Source: Wikipedia (CC BY-SA), summarised with AI and may contain errors.",
    quantity_note: "Quantities as stated on Wikipedia, with reference year; often estimated or dated.",
    grp_sensors: "Sensors", grp_weapons: "Weapons", grp_protection: "Protection",
    grp_communications: "Communications", grp_propulsion: "Propulsion", grp_other: "Other",
    disclaimer: "Summaries and translations are generated automatically and may contain errors. Always check the source. Figures come from the named sources and are not independently verified.",
    sources: "News sources",
    github: "Source code on GitHub",
    ago: (m) => m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`,
    loadError: "Could not load the news.",
  },
};

const COLORS = { war: "#e5534b", conflict: "#e0a030", tension: "#d4c43c" };
const PAGE = 24;

const state = {
  lang: localStorage.getItem("lang") || ((navigator.language || "nl").toLowerCase().startsWith("nl") ? "nl" : "en"),
  data: null, systems: null,
  tab: "news", conflict: null, system: null, sysConflict: null,
  cat: "all", q: "", sysQ: "", shown: PAGE, confMore: false, party: 0, mapTheme: localStorage.getItem("mapTheme") || "light", cbar: { open: false, level: null },
  arch: { period: "all", region: "", party: "", open: null }, timelines: {},
  aa: { range: "7", conf: "", q: "", shown: 50, index: null, days: {} },
};

let map, markers = {}, overlay = null, territoryGeo = null;

/* ---------------------------------------------------------------- helpers */
const $ = (s) => document.querySelector(s);
const t = (k, ...a) => { const v = I18N[state.lang][k]; return typeof v === "function" ? v(...a) : (v ?? k); };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => /^https?:\/\//i.test(u || "") ? u : "#";
const ago = (iso) => t("ago", Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000)));
const L10 = () => (state.lang === "nl" ? "nl-NL" : "en-GB");
const num = (n) => n == null ? "–" : Number(n).toLocaleString(L10());
const signed = (n) => n == null ? "–" : (n > 0 ? "+" : n < 0 ? "−" : "±") + Math.abs(n).toLocaleString(L10());
const fmtDate = (iso) => new Date(iso + (iso.length === 10 ? "T12:00:00Z" : "")).toLocaleDateString(L10(), { day: "numeric", month: "short", year: "numeric" });
const title = (it) => it[`title_${state.lang}`] || it.title_orig;
const tldr = (it) => it[`tldr_${state.lang}`] || "";
const byId = () => Object.fromEntries(state.data.items.map((it) => [it.id, it]));
let regionNames = null;
const countryName = (iso) => {
  try {
    if (!regionNames || regionNames._lang !== state.lang) { regionNames = new Intl.DisplayNames([state.lang], { type: "region" }); regionNames._lang = state.lang; }
    return regionNames.of(iso.toUpperCase());
  } catch { return iso.toUpperCase(); }
};
const flag = (iso, label) => `<span class="flag" tabindex="0" data-tip="${esc(label || countryName(iso))}"><span class="fi fi-${esc(iso)}"></span></span>`;

/* ---------------------------------------------------------------- routing */
function readHash() {
  const h = decodeURIComponent(location.hash.replace(/^#/, ""));
  state.tab = "news"; state.conflict = null; state.system = null; state.sysConflict = null; state.country = null; state.ctyAlliance = null;
  state.mode = "conflict"; state.gcountry = null;
  if (h.startsWith("situatie")) { state.tab = "situation"; const m = h.match(/c=([\w-]+)/); state.sitConflict = m ? m[1] : null; }
  else if (h.startsWith("archief")) { state.tab = "archive"; const m = h.match(/c=([\w-]+)/); state.arch.open = m ? m[1] : state.arch.open; }
  else if (h.startsWith("systeem/")) { state.tab = "systems"; state.system = h.slice(8); }
  else if (h.startsWith("land/")) { state.tab = "countries"; state.country = h.slice(5).toLowerCase(); }
  else if (h.startsWith("landen")) { state.tab = "countries"; const m = h.match(/a=([\w-]+)/); state.ctyAlliance = m ? m[1] : null; }
  else if (h.startsWith("algemeen")) { state.mode = "general"; state.gcountry = (h.split("/")[1] || "").toLowerCase() || null; }
  else if (h.startsWith("systemen")) { state.tab = "systems"; const m = h.match(/c=([\w-]+)/); state.sysConflict = m ? m[1] : null; }
  else { const m = h.match(/^c=([\w-]+)/); state.conflict = m ? m[1] : null; state.panelTab = /[?&]sit\b/.test(h) ? "situation" : "conflict"; }
}
function go(hash) { if (location.hash !== hash) location.hash = hash; else route(); }

function route() {
  readHash();
  $("#view-news").hidden = state.tab !== "news";
  $("#view-systems").hidden = state.tab !== "systems";
  $("#view-archive").hidden = state.tab !== "archive";
  $("#view-situation").hidden = state.tab !== "situation";
  $("#view-countries").hidden = state.tab !== "countries";
  document.querySelectorAll(".tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === state.tab));
  state.confMore = false;
  if (!state.data) return;
  if (state.tab === "news") { renderNewsPage(); setTimeout(() => map && map.invalidateSize(), 50); }
  else if (state.tab === "archive") renderArchive();
  else if (state.tab === "situation") renderSituation();
  else if (state.tab === "countries") renderCountries();
  else renderSystemsPage();
  window.scrollTo({ top: 0 });
}

/* -------------------------------------------------------------- statics */
function renderStatic() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll(".lang button").forEach((b) => b.classList.toggle("on", b.dataset.lang === state.lang));
  $("#search").placeholder = t("search");
  $("#sys-search").placeholder = t("sys_search");
  $("#more").textContent = t("more");
  $("#conf-reset").textContent = t("back_world");
  if (typeof applyMapTheme === "function") applyMapTheme();
  if (state.data) {
    const when = new Date(state.data.generated).toLocaleString(L10(), { dateStyle: "medium", timeStyle: "short" });
    $("#updated").textContent = `${t("updated")}: ${when}`;
    $("#sources").innerHTML = state.data.sources.map((s) => `<span class="${s.ok ? "" : "src-off"}">${esc(s.name)}</span>`).join(", ");
  }
}

/* ------------------------------------------------------------ news cards */
function card(it, opts = {}) {
  const d = state.data;
  const confName = Object.fromEntries(d.conflicts.map((c) => [c.key, c.name[state.lang]]));
  const translated = it.lang !== state.lang && it.ai;
  return `<article class="card ${opts.compact ? "compact" : ""}">
    ${it.image && !opts.noImage ? `<img src="${esc(safeUrl(it.image))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
    <div class="card-body">
      <div class="meta"><span>${esc(it.source)}${stypeBadge(it)}</span><span class="meta-r">${typeof locBtn === "function" ? locBtn(it) : ""}${ago(it.published)}</span></div>
      <h3><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(title(it))}</a></h3>
      ${tldr(it) ? `<p class="tldr">${esc(tldr(it))}</p>` : ""}
      ${translated ? `<span class="orig">${t("origTitle")}: ${esc(it.title_orig)}</span>` : ""}
      ${typeof readBtns === "function" ? readBtns(it) : ""}
      <div class="tags">
        ${it.conflicts.map((k) => `<a class="tag conflict-tag" href="#c=${esc(k)}">${esc(confName[k] || k)}</a>`).join("")}
        ${(it.systems || []).slice(0, 3).map((k) => `<a class="tag sys-tag" href="#systeem/${esc(k)}">${esc(sysName(k))}</a>`).join("")}
        ${it.cats.slice(0, 3).map((k) => `<span class="tag" data-cat="${esc(k)}">${esc(d.categories[k]?.[state.lang] || k)}</span>`).join("")}
      </div>
    </div>
  </article>`;
}
function stypeBadge(it) {
  if (!it.stype || it.stype === "independent") return "";
  return ` <span class="stype stype-${esc(it.stype)}" tabindex="0" data-tip="${esc(t("stype_tip_" + it.stype))}">${esc(t("stype_" + it.stype))}</span>`;
}
function sysName(id) { return state.systems?.systems.find((s) => s.id === id)?.name || id; }

/* ------------------------------------------------------------- news page */
function renderNewsPage() {
  const c = currentConflict();
  $("#conf-heading").innerHTML = c ? `<i class="dot ${esc(c.level)}"></i>${esc(c.name[state.lang])} ${badge(c)}` : esc(t("world"));
  if (c && state.partyFor !== c.key) { state.party = 0; state.partyFor = c.key; }
  $("#conf-reset").hidden = !c;
  if (typeof renderTimeBars === "function") { tLoadDays(() => timeApply(true)); }
  renderConflictNews(); renderPanel(); requestAnimationFrame(updateScrollHints); renderMap(); renderConflictList(); renderField(); renderFilters(); renderNews();
}
const currentConflict = () => state.data.conflicts.find((c) => c.key === state.conflict) || null;
const stOf = (c) => c.review ? "review" : (c.status?.status || "active");
const badge = (c) => `<span class="st st-${esc(stOf(c))}" ${c.review ? `data-tip="${esc(t("review_note"))}" tabindex="0"` : ""}>${t("st_" + stOf(c))}</span>`;

function rankedFor(key) { return rankedFrom(state.data.items, key); }
function rankedFrom(list, key) {
  const hl = new Set((state.data.digest?.highlights || []).map((h) => h.id));
  return list
    .filter((it) => !key || it.conflicts.includes(key))
    .map((it) => ({ it, score: (hl.has(it.id) ? 30 : 0) + (it.ai ? 2 : 0) + (it.image ? 1 : 0) - (Date.now() - new Date(it.published)) / 3.6e6 / 6 }))
    .sort((a, b) => b.score - a.score).map((x) => x.it);
}

// Map legend folds away on a phone (button shown only there by CSS)
$("#legend-toggle").addEventListener("click", (e) => {
  const open = $(".col-map").classList.toggle("legend-open"); e.currentTarget.setAttribute("aria-expanded", open);
});
const CN_FIRST = 8;
$("#conf-news").addEventListener("click", (e) => {
  const b = e.target.closest(".cn-more"); if (!b) return;
  state.confNewsOpen = state.conflict; $("#conf-news .cn-extra").classList.add("open"); b.remove();
});
function renderConflictNews() {
  // One scrollable column: the 2 most important articles as full cards, then the rest newest first,
  // then related articles (systems used in this conflict).
  const key = state.conflict;
  // the time slider above the map (reader.js) also filters this list
  const timed = typeof inWindow === "function";
  const pool = timed ? timeItems().filter((it) => inWindow(it.published)) : null;
  const ranked = timed ? rankedFrom(pool, key) : rankedFor(key);
  if (timed) { TIME.count.news.list = ranked.length; renderTimeBars(); }
  const top = ranked.slice(0, 2);
  const rest = ranked.slice(2).sort((a, b) => b.published.localeCompare(a.published));
  let related = [];
  if (key && state.systems) {
    const sysIds = new Set(state.systems.systems.filter((s) => s.conflicts.includes(key)).map((s) => s.id));
    related = state.data.items.filter((it) => !it.conflicts.includes(key) && (it.systems || []).some((s) => sysIds.has(s))).slice(0, 8);
  }
  const box = $("#conf-news");
  // Below 1150px the column has no scroll box of its own, so on a phone only the first CN_FIRST articles
  // show and the rest opens with a button (on a wide screen everything is in the scroll box as before).
  const all = [...top, ...rest];
  const extra = all.length - CN_FIRST + related.length;
  const open = state.confNewsOpen === key;
  box.innerHTML = top.length ? all.slice(0, CN_FIRST).map((it) => card(it)).join("") +
    `<div class="cn-extra ${open ? "open" : ""}">` + all.slice(CN_FIRST).map((it) => card(it)).join("") +
    (related.length ? `<h3 class="sub-h">${t("related")}</h3>` + related.map((it) => card(it, { compact: true, noImage: true })).join("") : "") + `</div>` +
    (extra > 0 && !open ? `<button type="button" class="cn-more">${t("cn_more", all.length > CN_FIRST ? all.length - CN_FIRST : related.length)} ▾</button>` : "")
    : `<p class="empty">${t("empty")}</p>`;
  box.scrollTop = 0;
}

// Clickable chips of the catalogue systems used in a conflict (each opens the system page)
function confSystemsHtml(key) {
  const list = (state.systems?.systems || []).filter((s) => s.conflicts.includes(key));
  if (!list.length) return "";
  const MAX = 14;
  return `<h3>${t("sys_conf_list")}</h3><div class="chips-row">${list.slice(0, MAX).map((s) =>
    `<a class="chip" href="#systeem/${esc(s.id)}">${flag(s.origin)}${esc(s.name)}</a>`).join("")}${list.length > MAX ? `<a class="chip" href="#systemen/c=${esc(key)}">${t("sys_more", list.length - MAX)}</a>` : ""}</div>`;
}

function renderPanel() {
  const c = currentConflict();
  const d = state.data;
  if (!c) {
    const lv = (l) => d.conflicts.filter((x) => x.level === l).length;
    const top = [...d.conflicts].sort((a, b) => b.count - a.count).slice(0, 6);
    $("#panel").innerHTML = `
      <p>${t("pick_conflict")}</p>
      <p class="muted">${t("world_summary", lv("war"), lv("conflict"), lv("tension"))}</p>
      <h3>${t("most_news")}</h3>
      <ul class="rank">${top.map((x) => `<li><a href="#c=${esc(x.key)}"><i class="dot ${esc(x.level)}"></i>${esc(x.name[state.lang])}</a><span>${x.count}</span></li>`).join("")}</ul>`;
    return;
  }
  const start = c.start ? new Date(c.start + "T12:00:00Z") : null;
  let dur = "";
  if (start) { const months = Math.max(0, Math.floor((Date.now() - start) / (30.44 * 864e5))); dur = t("duration", Math.floor(months / 12), months % 12); }
  const side = (list, i) => `<ul class="party ${state.party === i ? "on" : ""}" data-party="${i}" role="button" tabindex="0">` + (list || []).map((p) => `<li>${p.flag ? flag(p.flag, p.name[state.lang]) : `<span class="grp-icon ${p.kind === "org" ? "org" : ""}" aria-hidden="true"></span>`}<span>${esc(p.name[state.lang])}</span></li>`).join("") + "</ul>";
  const st = c.status || {};
  const tab = state.panelTab === "situation" ? "situation" : "conflict";
  // On a phone the conflict details fold away below the "Latest" line, so the news follows right away.
  const open = state.panelOpen === c.key;
  $("#panel").innerHTML = `
    <div class="ptabs" role="tablist">
      <button type="button" role="tab" data-ptab="conflict" aria-selected="${tab === "conflict"}" class="${tab === "conflict" ? "on" : ""}">${t("ptab_conf")}</button>
      <button type="button" role="tab" data-ptab="situation" aria-selected="${tab === "situation"}" class="${tab === "situation" ? "on" : ""}">${t("ptab_sit")}</button>
    </div>
    <div id="news-sit-panel" ${tab === "situation" ? "" : "hidden"}></div>
    <div id="panel-conf" class="${open ? "open" : ""}" ${tab === "conflict" ? "" : "hidden"}>
    <div class="facts">
      <div><span class="k">${t("since")}</span><span class="v">${start ? fmtDate(c.start) : "–"}${dur ? ` <span class="muted">(${dur})</span>` : ""}</span></div>
      ${c.start_label ? `<div class="muted small">${esc(c.start_label[state.lang])}</div>` : ""}
    </div>
    ${c.review ? `<p class="small review-note">${t("review_note")}</p>` : ""}
    ${st.status === "ended" && st.end ? `<p class="small"><b>${t("ended_on")}:</b> ${fmtDate(st.end.date)}${st.end["outcome_" + state.lang] ? ` · ${esc(st.end["outcome_" + state.lang])}` : ""}${st.end.agreement ? ` · ${t("agreement")}: ${esc(st.end.agreement)}` : ""}</p>` : ""}
    <div class="sides">
      ${side(c.sides?.[0], 0)}
      <span class="vs">${t("vs")}</span>
      ${side(c.sides?.[1], 1)}
    </div>
    ${c.latest ? `<p class="latest"><b>${t("latestLabel")}:</b> ${esc(c.latest[state.lang])}</p>` : ""}
    <button type="button" class="pc-toggle" aria-expanded="${open}" aria-controls="pc-more">
      <span>${open ? t("pc_less") : t("pc_more")}</span>${CHEVRON}
    </button>
    <div id="pc-more" class="pc-more">
    <p class="muted">${esc(c.background[state.lang])}</p>
    ${statsHtml(c.key)}
    <div class="panel-links">
      ${c.liveuamap ? `<a class="btn" href="${esc(safeUrl(c.liveuamap))}" target="_blank" rel="noopener">${t("liveuamap")}</a>` : ""}
      <a class="btn" href="#systemen/c=${esc(c.key)}">${t("systems_in")}</a>
      <a class="btn" href="#situatie?c=${esc(c.key)}">${t("sit_link")}</a>
    </div>
    ${confSystemsHtml(c.key)}
    </div>
    </div>`;
  if (typeof renderNewsSitPanel === "function") renderNewsSitPanel();
  $("#panel").querySelectorAll("[data-party]").forEach((el) => {
    const pick = () => { state.party = Number(el.dataset.party); state.panelOpen = c.key; renderPanel(); $("#losses-party")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
    el.addEventListener("click", (e) => { if (!e.target.closest("a")) pick(); });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
  });
}

// Conflict | Situatie tabs in the news panel
function setPanelTab(tab) {
  state.panelTab = tab;
  document.querySelectorAll("#panel [data-ptab]").forEach((b) => { const on = b.dataset.ptab === tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
  const conf = $("#panel-conf"), sit = $("#news-sit-panel");
  if (conf) conf.hidden = tab !== "conflict";
  if (sit) sit.hidden = tab !== "situation";
  $("#panel").scrollTop = 0;
  requestAnimationFrame(updateScrollHints);
}
$("#panel").addEventListener("click", (e) => {
  const b = e.target.closest("[data-ptab]"); if (b) setPanelTab(b.dataset.ptab);
  const tg = e.target.closest(".pc-toggle"); if (!tg) return;
  const box = $("#panel-conf"), open = !box.classList.contains("open");
  box.classList.toggle("open", open); tg.setAttribute("aria-expanded", open);
  tg.querySelector("span").textContent = open ? t("pc_less") : t("pc_more");
  state.panelOpen = open ? state.conflict : null;
  if (!open) tg.scrollIntoView({ block: "nearest" });
});
// Two stacked down-chevrons; turned upside down when the section is open.
const CHEVRON = `<svg class="chev" width="22" height="14" viewBox="0 0 22 14" aria-hidden="true"><path d="M3 2l8 5 8-5M3 7l8 5 8-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ------------------------------------------------------ losses per party */
// One plain table per source (like the original layout); no verification badges here.
function periodLine(since, date, hasDay) {
  if (!since && !date) return "";
  const prev = date ? new Date(new Date(date + "T12:00:00Z") - 864e5).toISOString().slice(0, 10) : null;
  return `<p class="period">${since ? t("period_since", fmtDate(since), date ? fmtDate(date) : "") : t("period_on", fmtDate(date))}` +
    (hasDay && date ? `<br>${t("period_day", fmtDate(prev), fmtDate(date))}` : "") + `</p>`;
}
function srcTable(figs) {
  const f0 = figs[0];
  const by = f0.claimed_by ? (f0.claimed_by.length === 2 ? countryName(f0.claimed_by) : f0.claimed_by) : "";
  return periodLine(f0.since, f0.date, figs.some((f) => f.d24)) + `<table class="stats"><thead><tr><th></th><th>${t("total")}</th><th>${t("day")}</th></tr></thead><tbody>
    ${figs.map((f) => `<tr><td>${esc(t("m_" + f.metric))}</td><td>${num(f.value)}</td><td>${f.d24 ? "+" + num(f.d24) : "–"}</td></tr>`).join("")}
    </tbody></table>
    <p class="src">${f0.date ? `${t("as_of")}: ${fmtDate(f0.date)} · ` : ""}${t("source")}: <a href="${esc(safeUrl(f0.url))}" target="_blank" rel="noopener">${esc(f0.source)}</a>${by ? ` (${t("according_to")} ${esc(by)})` : ""}</p>`;
}
function incidentsHtml(list) {
  if (!list?.length) return "";
  return `<div class="stat-block"><h4>${t("incidents")}</h4><p class="small muted">${t("incidents_note")}</p><ul class="incidents">
    ${list.map((f) => `<li><span class="muted small">${fmtDate(f.date)}</span> ${esc(t("m_" + f.metric))}: <b>${num(f.value)}</b>${f.claimed_by ? ` <span class="muted small">(${t("according_to")} ${esc(f.claimed_by)})</span>` : ""}<br>
      <a class="small" href="${esc(safeUrl(f.url))}" target="_blank" rel="noopener">${esc(f["title_" + state.lang] || f.source)}</a> <span class="muted small">${esc(f.source)}</span></li>`).join("")}
  </ul></div>`;
}
function lossesHtml(c) {
  if (!c) return "";
  const L = state.data.stats?.losses?.[c.key];
  if ((c.key === "ukraine" && state.party === 0) || (c.key === "gaza" && state.party === 1)) return incidentsHtml(L?.incidents?.[state.party]);  // shown in the detailed tables below
  const figs = L?.sides?.[state.party] || [];
  const names = (c.sides?.[state.party] || []).map((p) => p.name[state.lang]).join(", ");
  const bySrc = {};
  for (const f of figs) (bySrc[f.source] ||= []).push(f);
  return `<div class="stat-block" id="losses-party">
    <h3>${t("losses_of")} ${esc(names)}</h3>
    ${figs.length ? Object.values(bySrc).map(srcTable).join("") : `<p><span class="unknown">${t("unknown")}</span> · <span class="small muted">${t("no_figures")}</span></p>`}
  </div>` + incidentsHtml(L?.incidents?.[state.party]);
}

// UCDP: estimated deaths per side, civilians and a bar per month (data/ucdp via losses.py).
function ucdpHtml(c) {
  const u = c && state.data.stats?.losses?.[c.key]?.ucdp;
  if (!u) return "";
  const side = (i) => (c.sides?.[i] || []).map((p) => p.name[state.lang]).join(", ");
  const other = (u.other || []).reduce((a, o) => a + o[1], 0);
  const row = (label, v) => v ? `<tr><td>${esc(label)}</td><td>${num(v)}</td></tr>` : "";
  const ms = u.monthly || [], W = 300, H = 70, hi = Math.max(1, ...ms.map((m) => m[1])), bw = W / Math.max(ms.length, 1);
  const bars = ms.map((m, i) => {
    const h = m[1] / hi * (H - 2), hc = m[2] / hi * (H - 2), x = (i * bw).toFixed(1), w = Math.max(bw - 0.6, 0.4).toFixed(1);
    return `<g><title>${esc(m[0])}: ${num(m[1])} (${t("ucdp_month_civ")} ${num(m[2])})</title><rect x="${x}" y="${(H - h).toFixed(1)}" width="${w}" height="${h.toFixed(1)}" fill="#e5534b" opacity=".55"/><rect x="${x}" y="${(H - hc).toFixed(1)}" width="${w}" height="${hc.toFixed(1)}" fill="#e5534b"/></g>`;
  }).join("");
  const ym = (s) => new Date(s + "-15T12:00:00Z").toLocaleDateString(L10(), { month: "short", year: "numeric" });
  return `<div class="stat-block" id="ucdp">
    <h3>${t("ucdp_title")}</h3>
    ${periodLine(u.since, u.through, false)}
    <table class="stats"><tbody>
      ${row(side(0), u.sides?.[0])}${row(side(1), u.sides?.[1])}${row(t("ucdp_other"), other)}${row(t("ucdp_civ"), u.civilians)}${row(t("ucdp_unknown"), u.unknown)}
      <tr><td><b>${t("ucdp_total")}</b></td><td><b>${num(u.best)}</b></td></tr>
    </tbody></table>
    ${ms.length > 1 ? `<h4>${t("ucdp_month")}</h4><svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${t("ucdp_month")}">${bars}</svg>
    <div class="spark-axis"><span>${ym(ms[0][0])}</span><span>max ${num(hi)}</span><span>${ym(ms.at(-1)[0])}</span></div>` : ""}
    <p class="small muted">${t("ucdp_note", fmtDate(u.through))}</p>
    <p class="src">${t("source")}: <a href="${esc(safeUrl(u.url))}" target="_blank" rel="noopener">UCDP, Uppsala University</a> (CC BY 4.0)</p>
  </div>`;
}

function srcLine(block) {
  if (!block) return "";
  return `<p class="src">${t("as_of")}: ${fmtDate(block.date)} · ${t("source")}: ${(block.sources || []).map((s) => `<a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(", ")}</p>`;
}

function sparkline(series) {
  if (!series || series.length < 2) return "";
  const W = 300, H = 60, ys = series.map((s) => s[1]);
  const lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
  const pts = series.map((s, i) => `${(i / (series.length - 1) * W).toFixed(1)},${(H - 4 - (s[1] - lo) / span * (H - 8)).toFixed(1)}`).join(" ");
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="trend"><polyline points="${pts}" fill="none" stroke="#e5534b" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>
    <div class="spark-axis"><span>${fmtDate(series[0][0])}</span><span>${num(lo)}–${num(hi)} km²</span><span>${fmtDate(series.at(-1)[0])}</span></div>`;
}

function statsHtml(key) {
  const s = state.data.stats || {};
  const lp = lossesHtml(currentConflict()) + ucdpHtml(currentConflict());
  const p0 = state.party === 0;
  if (key === "ukraine") {
    const ter = s.ukraine?.territory, los = s.ukraine?.losses;
    let h = "";
    if (ter) {
      const ch = (k) => { const c = ter.changes?.[k]; return c ? `<div class="chg ${c.km2 > 0 ? "up" : c.km2 < 0 ? "down" : ""}"><span class="k">${t(k === "d1" ? "h24" : k)}</span><span class="v">${signed(c.km2)} km²</span><span class="p">${c.pct > 0 ? "+" : ""}${c.pct.toLocaleString(L10(), { maximumFractionDigits: 2 })}%</span></div>` : ""; };
      h += `<div class="stat-block">
        <h3>${t("territory")}</h3>
        <div class="big">${num(ter.km2)} km² <span class="muted">· ${ter.pct_of_ukraine.toLocaleString(L10())}% ${t("of_ukraine")}</span></div>
        <div class="chgs">${ch("d1")}${ch("d7")}${ch("d30")}</div>
        <p class="small">${t("since_invasion", num(ter.since_invasion_km2), num(ter.pre_invasion_km2))}</p>
        ${sparkline(ter.series)}
        ${srcLine(ter)}
      </div>`;
    }
    if (los && p0) {
      h += `<div class="stat-block">
        <h3>${t("losses_ru")}</h3>
        ${periodLine("2022-02-24", los.date, true)}
        <table class="stats"><thead><tr><th></th><th>${t("total")}</th><th>${t("day")}</th></tr></thead><tbody>
        ${los.categories.map((c) => `<tr><td>${esc(t("cat_" + c.key))}</td><td>${num(c.total)}</td><td>${c.d24 ? "+" + num(c.d24) : "–"}</td></tr>`).join("")}
        </tbody></table>
        <p class="small muted">${t("losses_note")}</p>
        ${los.confirmed ? `<h4>${t("confirmed")}</h4>${periodLine("2022-02-24", null, false)}<table class="stats"><tbody>${los.confirmed.map((c) => `<tr><td>${esc(c.type)}</td><td>${num(c.total)}</td><td>${c.d24 ? "+" + num(c.d24) : "–"}</td></tr>`).join("")}</tbody></table>` : ""}
        ${srcLine(los)}
      </div>`;
    }
    return lp + h;
  }
  if (key === "gaza" && s.gaza?.casualties && !p0) {
    const g = s.gaza.casualties;
    const row = (k, v, d) => v == null ? "" : `<tr><td>${t(k)}</td><td>${num(v)}</td><td>${d ? "+" + num(d) : "–"}</td></tr>`;
    return lp + `<div class="stat-block"><h3>${t("gaza_cas")}</h3>${periodLine("2023-10-07", g.date, true)}
      <table class="stats"><thead><tr><th></th><th>${t("total")}</th><th>${t("day")}</th></tr></thead><tbody>
      ${row("killed", g.killed, g.d24)}${row("injured", g.injured)}${row("children", g.children)}${row("women", g.women)}
      </tbody></table><p class="small muted">${t("gaza_note")}</p>${srcLine(g)}</div>`;
  }
  return lp || `<p class="small muted">${t("no_stats")}</p>`;
}

/* ------------------------------------------------------------------- map */
function initMap() {
  if (typeof L === "undefined") { $("#map").hidden = true; return; }
  map = L.map("map", { worldCopyJump: true, zoomSnap: 0.5 }).setView([28, 25], 2);
  // OpenStreetMap's own tiles: free, no key, attribution required. Light by default; dark = CSS filter.
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 10,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  addThemeToggle(map);
  applyMapTheme();
}
function addThemeToggle(m) {
  const Toggle = L.Control.extend({
    options: { position: "topright" },
    onAdd() {
      const b = L.DomUtil.create("button", "map-theme");
      b.type = "button";
      L.DomEvent.disableClickPropagation(b);
      b.addEventListener("click", () => { state.mapTheme = state.mapTheme === "dark" ? "light" : "dark"; localStorage.setItem("mapTheme", state.mapTheme); applyMapTheme(); });
      return b;
    },
  });
  new Toggle().addTo(m);
}
function applyMapTheme() {
  const dark = state.mapTheme === "dark";
  document.querySelectorAll("#map, #sit-map").forEach((el) => el.classList.toggle("map-dark", dark));
  document.querySelectorAll(".map-theme").forEach((b) => { b.textContent = dark ? "☀️" : "🌙"; b.title = dark ? t("theme_light") : t("theme_dark"); b.setAttribute("aria-label", b.title); });
}

async function renderMap() {
  if (!map) return;
  const d = state.data, sel = state.conflict;
  Object.values(markers).forEach((m) => m.remove());
  markers = {};
  if (overlay) { overlay.remove(); overlay = null; }
  for (const c of d.conflicts) {
    const on = c.key === sel;
    if (stOf(c) === "ended" && !on) continue;
    const m = L.circleMarker([c.lat, c.lon], {
      radius: 7 + Math.min(14, Math.sqrt(c.count) * 2.2),
      color: COLORS[c.level] || "#999", weight: on ? 3 : 2, fillColor: COLORS[c.level] || "#999",
      fillOpacity: on ? 0.08 : sel ? 0.15 : 0.45, opacity: sel && !on ? 0.4 : 1,
      interactive: !on,   // the picked conflict's circle must not cover the aircraft, fires and reports below it
    }).addTo(map);
    m.bindTooltip(`${esc(c.name[state.lang])} · ${t("articles", c.count)}`);
    m.on("click", () => go(`#c=${c.key}`));
    markers[c.key] = m;
  }
  const legend = [];
  if (!sel) {
    if (typeof newsSituation === "function") newsSituation(false);
    map.flyTo([28, 25], 2, { duration: 0.5 }); $("#map-legend").innerHTML = ""; return;
  }
  const c = currentConflict();
  overlay = L.layerGroup().addTo(map);
  if (sel === "ukraine" && d.stats?.ukraine?.territory?.has_layer) {
    try {
      territoryGeo = territoryGeo || await (await fetch("data/ukraine_territory.geojson", { cache: "no-cache" })).json();
      const styles = { occupied: { color: "#e5534b", weight: 1, fillOpacity: 0.22 }, gained: { color: "#ff2d2d", weight: 1, fillOpacity: 0.8 }, lost: { color: "#4fa3ff", weight: 1, fillOpacity: 0.8 } };
      L.geoJSON(territoryGeo, { style: (f) => styles[f.properties.kind] || styles.occupied,
        onEachFeature: (f, l) => f.properties.km2 && l.bindTooltip(`${t(f.properties.kind === "gained" ? "map_gained" : "map_lost")}: ${num(f.properties.km2)} km²`) }).addTo(overlay);
      legend.push(`<span><i class="sw" style="background:rgba(229,83,75,.35)"></i>${t("map_occupied")}</span>`,
        `<span><i class="sw" style="background:#ff2d2d"></i>${t("map_gained")}</span>`,
        `<span><i class="sw" style="background:#4fa3ff"></i>${t("map_lost")}</span>`);
    } catch { /* layer is optional */ }
  }
  $("#map-legend").innerHTML = legend.join("");
  // news and posts with a place, aircraft, fires, chokepoints and warnings of this conflict (situation.js)
  if (typeof newsSituation === "function" && await newsSituation(true)) return;
  if (state.conflict !== sel) return;
  map.flyTo([c.lat, c.lon], sel === "ukraine" ? 5.5 : 5, { duration: 0.6 });
}

/* ------------------------------------------------------- conflict list */
function renderConflictList() {
  const live = state.data.conflicts.filter((c) => stOf(c) !== "ended");
  const lvl = state.cbar.level;
  const list = live.filter((c) => !lvl || c.level === lvl).sort((a, b) => b.count - a.count);
  const n = (l) => live.filter((c) => c.level === l).length, nr = live.filter((c) => c.review).length;
  $("#cbar-counts").innerHTML = ["war", "conflict", "tension"].map((l) =>
    `<span class="cbar-count ${lvl === l ? "on" : ""}" data-level="${l}" role="button" tabindex="0"><i class="dot ${l}"></i>${t("n_" + l, n(l))}</span>`).join("") +
    (nr ? `<span class="st st-review">${t("n_review", nr)}</span>` : "");
  $("#archive-link").textContent = t("view_archive");
  $("#conflict-list").innerHTML = list.map((c) => `
    <a class="conf ${state.conflict === c.key ? "on" : ""}" href="#c=${esc(c.key)}">
      <div class="conf-head">
        <span class="conf-name"><i class="dot ${esc(c.level)}"></i>${esc(c.name[state.lang])}</span>
        <span class="conf-count">${stOf(c) !== "active" ? badge(c) + " " : ""}${t("articles", c.count)}</span>
      </div>
      <div class="conf-flags">${(c.sides || []).flat().filter((p) => p.flag).map((p) => `<span class="fi fi-${esc(p.flag)}" title="${esc(p.name[state.lang])}"></span>`).join("")}</div>
      ${c.latest ? `<p class="latest">${esc(c.latest[state.lang])}</p>` : `<p>${esc(c.background[state.lang])}</p>`}
    </a>`).join("");
}

/* ------------------------------------------------------------ all news */
function filtered() {
  const q = state.q.trim().toLowerCase();
  return state.data.items.filter((it) =>
    (state.cat === "all" || it.cats.includes(state.cat)) &&
    (!q || [it.title_en, it.title_nl, it.title_orig, it.tldr_en, it.tldr_nl, it.source].join(" ").toLowerCase().includes(q)));
}
function renderFilters() {
  const d = state.data;
  const count = (k) => d.items.filter((it) => it.cats.includes(k)).length;
  const chips = [["all", t("all"), d.items.length], ...Object.entries(d.categories).map(([k, v]) => [k, v[state.lang], count(k)])];
  $("#filters").innerHTML = chips.map(([k, label, n]) =>
    `<button class="chip ${state.cat === k ? "on" : ""}" data-cat="${esc(k)}">${esc(label)}<small>${n}</small></button>`).join("");
}
function renderNews() {
  const items = filtered();
  $("#news").innerHTML = items.length ? items.slice(0, state.shown).map((it) => card(it)).join("") : `<p class="empty">${t("empty")}</p>`;
  $("#more").hidden = items.length <= state.shown;
}

/* -------------------------------------------------------- from the field */
function renderField() {
  const posts = (state.data.field || []).filter((p) => !state.conflict || p.conflict === state.conflict).slice(0, 12);
  $("#field-section").hidden = !posts.length;
  $("#field").innerHTML = posts.map((p, i) => {
    const tl = p["tldr_" + state.lang] || "";
    const st = p.status || "unverified";
    const reason = p["reason_" + state.lang];
    const media = (p.images || []).slice(0, 2);
    return `<article class="post">
      <div class="meta"><span>${esc(p.platform)} · ${esc(p.author || "")}</span><span>${p.published ? ago(p.published) : ""}</span></div>
      <div class="post-badges">${typeof sideTile === "function" ? sideTile(p) : ""}<span class="ver ver-${esc(st)}" ${reason ? `tabindex="0" data-tip="${esc(reason)}"` : ""}>${t("v_" + st)}</span>
        ${(p.flags || []).map((f) => `<span class="pflag">${t("f_" + f)}</span>`).join("")}</div>
      ${tl ? `<p class="tldr">${esc(tl)}</p>` : ""}
      <details><summary>${t("orig_text")}</summary><p class="small">${esc(p.text)}</p></details>
      ${media.length ? `<div class="post-media blurred" id="pm-${i}">
          ${p.graphic ? `<div class="nsfw">${t("graphic_warn")}</div>` : ""}
          <div class="pm-imgs">${media.map((m) => `<img src="${esc(safeUrl(m))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`).join("")}</div>
          ${p.video ? `<span class="pm-video">▶ ${t("video")}</span>` : ""}
          <button class="link-btn pm-toggle" data-pm="${i}">${t("show_media")}</button>
        </div>` : ""}
      <a class="small" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener">${t("view_original")} ${esc(p.platform)} ↗</a>
    </article>`;
  }).join("");
}

/* ------------------------------------------------------------- archive */
function renderArchive() {
  const d = state.data, A = state.arch, L = state.lang;
  const regions = [...new Set(d.conflicts.map((c) => c.region?.[L]).filter(Boolean))].sort();
  const sel = (id, opts, val) => `<select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  $("#arch-filters").innerHTML = `
    <label>${t("f_period")} ${sel("af-period", [["all", t("per_all")], ["running", t("per_running")], ["ended_1y", t("per_ended_1y")], ["ended", t("per_ended")]], A.period)}</label>
    <label>${t("f_region")} ${sel("af-region", [["", t("all_regions")], ...regions.map((r) => [r, r])], A.region)}</label>
    <label>${t("f_party")} <input id="af-party" type="search" value="${esc(A.party)}" placeholder="${esc(t("party_ph"))}"></label>`;
  $("#af-period").onchange = (e) => { A.period = e.target.value; renderArchiveList(); };
  $("#af-region").onchange = (e) => { A.region = e.target.value; renderArchiveList(); };
  $("#af-party").oninput = (e) => { A.party = e.target.value; renderArchiveList(); };
  renderArchiveList();
  renderArticleArchive();
}
function partyText(c) {
  return (c.sides || []).flat().map((p) => [p.name?.en, p.name?.nl, p.flag ? countryName(p.flag) : ""].join(" ")).join(" ") + " " + (c.countries || []).map(countryName).join(" ");
}
function renderArchiveList() {
  const d = state.data, A = state.arch, L = state.lang;
  const yearAgo = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const q = A.party.trim().toLowerCase();
  const list = d.conflicts.filter((c) => {
    const st = stOf(c), end = c.status?.end?.date || "";
    if (A.period === "running" && st === "ended") return false;
    if (A.period === "ended" && st !== "ended") return false;
    if (A.period === "ended_1y" && !(st === "ended" && end >= yearAgo)) return false;
    if (A.region && c.region?.[L] !== A.region) return false;
    if (q && !partyText(c).toLowerCase().includes(q)) return false;
    return true;
  }).sort((a, b) => (stOf(a) === "ended") - (stOf(b) === "ended") || (b.start || "").localeCompare(a.start || ""));
  $("#arch-list").innerHTML = list.length ? list.map((c) => {
    const st = c.status || {}, open = A.open === c.key;
    return `<article class="arch ${open ? "open" : ""}">
      <button class="arch-head" data-arch="${esc(c.key)}" aria-expanded="${open}">
        <span class="conf-name"><i class="dot ${esc(c.level)}"></i>${esc(c.name[L])}</span>
        <span class="arch-meta">${badge(c)} <span class="muted small">${c.start ? fmtDate(c.start) : "?"} – ${st.end?.date ? fmtDate(st.end.date) : "…"}</span>
          <span class="conf-flags">${(c.sides || []).flat().filter((p) => p.flag).map((p) => flag(p.flag, p.name[L])).join("")}</span></span>
      </button>
      ${open ? `<div class="arch-body">
        <p class="muted">${esc(c.region?.[L] || "")} · ${esc(c.background[L])}</p>
        ${st.end ? `<p><b>${t("ended_on")}:</b> ${fmtDate(st.end.date)}${st.end["outcome_" + L] ? `<br><b>${t("outcome")}:</b> ${esc(st.end["outcome_" + L])}` : ""}${st.end.agreement ? `<br><b>${t("agreement")}:</b> ${esc(st.end.agreement)}` : ""}</p>` : ""}
        ${st.fighting_7d != null ? `<p class="small muted">${t("fighting_week", st.fighting_7d)}</p>` : ""}
        <h4>${t("timeline")}</h4><div id="tl-${esc(c.key)}">…</div>
        ${st.history?.length ? `<h4>${t("history")}</h4><ul class="hist">${st.history.map((h) => `<li>${fmtDate(h.date)}: ${t("st_" + h.from)} → ${t("st_" + h.to)}</li>`).join("")}</ul>` : ""}
        <a class="btn" href="#c=${esc(c.key)}">${t("open_conflict")}</a>
      </div>` : ""}
    </article>`;
  }).join("") : `<p class="empty">${t("archive_empty")}</p>`;
  if (A.open && list.some((c) => c.key === A.open)) loadTimeline(A.open);
}
/* Artikelarchief: data/archive/index.json lists the days, data/archive/YYYY-MM-DD.json the articles. */
async function renderArticleArchive() {
  const A = state.aa, L = state.lang, d = state.data;
  if (!A.index) {
    $("#aa-list").innerHTML = `<p class="small muted">${t("aa_loading")}</p>`;
    try { A.index = await (await fetch("data/archive/index.json", { cache: "no-cache" })).json(); } catch { A.index = { days: {} }; }
  }
  const allDays = Object.keys(A.index.days || {}).sort().reverse();
  const months = [...new Set(allDays.map((x) => x.slice(0, 7)))];
  const sel = (id, opts, val) => `<select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const monthName = (m) => new Date(m + "-15T12:00:00Z").toLocaleDateString(L10(), { month: "long", year: "numeric" });
  $("#aa-filters").innerHTML = `
    <label>${t("f_period")} ${sel("aa-range", [["7", t("aa_7")], ["30", t("aa_30")], ...months.map((m) => [m, monthName(m)]), ["all", t("aa_all")]], A.range)}</label>
    <label>${t("aa_conflict")} ${sel("aa-conf", [["", t("aa_all_conf")], ...d.conflicts.map((c) => [c.key, c.name[L]])], A.conf)}</label>
    <label>${t("search")} <input id="aa-q" type="search" value="${esc(A.q)}" placeholder="${esc(t("aa_search"))}"></label>`;
  $("#aa-range").onchange = (e) => { A.range = e.target.value; A.shown = 50; renderArticleArchive(); };
  $("#aa-conf").onchange = (e) => { A.conf = e.target.value; A.shown = 50; renderArticleList(); };
  $("#aa-q").oninput = (e) => { A.q = e.target.value; A.shown = 50; renderArticleList(); };
  if (!allDays.length) { $("#aa-list").innerHTML = `<p class="empty">${t("aa_none")}</p>`; return; }
  const from = /^\d+$/.test(A.range) ? new Date(Date.now() - (Number(A.range) - 1) * 864e5).toISOString().slice(0, 10) : "";
  A.want = allDays.filter((x) => A.range === "all" || (from ? x >= from : x.startsWith(A.range)));
  const missing = A.want.filter((x) => !A.days[x]);
  if (missing.length) {
    $("#aa-list").innerHTML = `<p class="small muted">${t("aa_loading")}</p>`;
    await Promise.all(missing.map(async (x) => {
      try { A.days[x] = await (await fetch(`data/archive/${x}.json`, { cache: "no-cache" })).json(); } catch { A.days[x] = []; }
    }));
  }
  renderArticleList();
}
function renderArticleList() {
  const A = state.aa, d = state.data, q = A.q.trim().toLowerCase();
  const confName = Object.fromEntries(d.conflicts.map((c) => [c.key, c.name[state.lang]]));
  const list = (A.want || []).flatMap((x) => A.days[x] || []).filter((r) =>
    (!A.conf || (r.conflicts || []).includes(A.conf)) &&
    (!q || [r.title_nl, r.title_en, r.tldr_nl, r.tldr_en, r.source].join(" ").toLowerCase().includes(q)));
  const rows = list.slice(0, A.shown).map((r) => `<article class="card compact"><div class="card-body">
      <div class="meta"><span>${esc(r.source)}${stypeBadge(r)}</span><span class="meta-r">${typeof locBtn === "function" ? locBtn(r) : ""}${fmtDate(r.published)} ${r.published.slice(11, 16)}</span></div>
      <h3><a href="${esc(safeUrl(r.link))}" target="_blank" rel="noopener">${esc(r["title_" + state.lang] || r.title_en || r.title_nl)}</a></h3>
      ${tldr(r) ? `<p class="tldr">${esc(tldr(r))}</p>` : ""}
      ${typeof readBtns === "function" ? readBtns(r) : ""}
      <div class="tags">${(r.conflicts || []).map((k) => `<a class="tag conflict-tag" href="#c=${esc(k)}">${esc(confName[k] || k)}</a>`).join("")}
        ${(r.cats || []).slice(0, 3).map((k) => `<span class="tag" data-cat="${esc(k)}">${esc(d.categories[k]?.[state.lang] || k)}</span>`).join("")}</div>
    </div></article>`).join("");
  $("#aa-list").innerHTML = `<p class="small muted">${t("aa_count", list.length, (A.want || []).length)}</p>` +
    (list.length ? `<div class="aa-items">${rows}</div>` : `<p class="empty">${t("aa_empty")}</p>`) +
    (list.length > A.shown ? `<button id="aa-more" class="btn">${t("show_more", list.length - A.shown)}</button>` : "");
  const more = $("#aa-more");
  if (more) more.onclick = () => { A.shown += 100; renderArticleList(); };
}
async function loadTimeline(key) {
  const box = () => document.getElementById("tl-" + key);
  if (!(key in state.timelines)) {
    try { state.timelines[key] = await (await fetch(`data/timeline/${encodeURIComponent(key)}.json`, { cache: "no-cache" })).json(); }
    catch { state.timelines[key] = []; }
  }
  const tl = state.timelines[key] || [], el = box();
  if (!el) return;
  if (!tl.length) { el.innerHTML = `<p class="small muted">${t("no_timeline")}</p>`; return; }
  const last = tl.slice(-90), max = Math.max(1, ...last.map((e) => e.count));
  const W = 600, H = 70, bw = W / Math.max(last.length, 30);
  const bars = last.map((e, i) => `<rect x="${(i * bw).toFixed(1)}" y="${(H - e.count / max * H).toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${(e.count / max * H).toFixed(1)}" fill="#6fb37a"><title>${fmtDate(e.date)}: ${e.count} (${e.fighting})</title></rect>` +
    (e.fighting ? `<rect x="${(i * bw).toFixed(1)}" y="${(H - e.fighting / max * H).toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${(e.fighting / max * H).toFixed(1)}" fill="#e5534b"/>` : "")).join("");
  const recent = [...tl].reverse().slice(0, 7);
  el.innerHTML = `<svg class="tl" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${bars}</svg>
    <div class="spark-axis"><span>${fmtDate(last[0].date)}</span><span>${fmtDate(last.at(-1).date)}</span></div>
    <ul class="tl-days">${recent.map((e) => `<li><b>${fmtDate(e.date)}</b> <span class="muted small">(${e.count})</span>${(e.top || []).slice(0, 3).map((x) => `<br><a href="${esc(safeUrl(x.link))}" target="_blank" rel="noopener">${esc(x["title_" + state.lang])}</a> <span class="muted small">${esc(x.source)}</span>`).join("")}</li>`).join("")}</ul>`;
}

/* --------------------------------------------------------- systems page */
const SILHOUETTE = { land: "M6 30h52l-4-8H44l-4-6H22l-2 6H10z M14 34a4 4 0 1 0 0.1 0M30 34a4 4 0 1 0 0.1 0M46 34a4 4 0 1 0 0.1 0", airdef: "M10 36h44v-6H10z M18 30l10-16 4 2-8 14z M36 30l8-14 4 2-6 12z", air: "M4 26l24-4 6-12h4l-2 12 20 2v4l-20 2 2 12h-4l-6-12-24-4z", unmanned: "M8 24h48v4H8z M26 20h12v12H26z M4 22h8v8H4z M52 22h8v8h-8z", naval: "M4 30h56l-8 8H12z M20 30v-8h14v8 M34 30v-12h4v12", missiles: "M8 30l40-8 8 4-8 4-40 8z M10 28l-4-6 6 2z M10 36l-4 6 6-2z" };
function sysGroupOf(sub) { for (const [g, v] of Object.entries(state.systems.groups)) if (v.subs[sub]) return g; return "land"; }
function placeholder(s) {
  return `<svg class="sil" viewBox="0 0 64 48" aria-hidden="true"><path d="${SILHOUETTE[sysGroupOf(s.sub)]}" fill="currentColor"/></svg>`;
}
function sideFlags(s, key) {
  const isos = key ? (s.used_in[key] || []) : [...new Set(Object.values(s.used_in).flat())];
  return isos.map((iso) => flag(iso)).join("");
}

// Search text per system: name, aliases, type, category, manufacturer and country of origin, in NL and EN.
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Adjectives so "Russische tank" or "German howitzer" also match on the country of origin.
const DEMONYM = { us: "amerikaanse american usa vs", ru: "russische russian", de: "duitse german", fr: "franse french", nl: "nederlandse dutch",
  gb: "britse engelse british uk", il: "israelische israeli", cn: "chinese", se: "zweedse swedish", kr: "zuid-koreaanse koreaanse south korean",
  eu: "europese european", ua: "oekraiense ukrainian", tr: "turkse turkish", pl: "poolse polish", no: "noorse norwegian", br: "braziliaanse brazilian",
  it: "italiaanse italian", es: "spaanse spanish", jp: "japanse japanese", fi: "finse finnish", in: "indiase indian", ir: "iraanse iranian", su: "sovjet soviet" };
const sysHay = new Map();
function sysHaystack(s) {
  if (sysHay.has(s.id)) return sysHay.get(s.id);
  const D = s.detail || {}, W = s.wd || {}, G = state.systems.groups, g = G[sysGroupOf(s.sub)];
  const isos = [...new Set([s.origin, ...(W.origin || [])].filter(Boolean))];
  const names = (iso, lang) => { try { return new Intl.DisplayNames([lang], { type: "region" }).of(iso.toUpperCase()); } catch { return ""; } };
  const parts = [s.name, s.id.replace(/-/g, " "), ...(s.aliases || []), D.type_nl, D.type_en, D.manufacturer, ...(W.manufacturer || []),
    g?.nl, g?.en, g?.subs[s.sub]?.nl, g?.subs[s.sub]?.en, ...isos.flatMap((i) => [i, names(i, "nl"), names(i, "en"), DEMONYM[i]])];
  const h = fold(parts.filter(Boolean).join(" | "));
  sysHay.set(s.id, h);
  return h;
}
// Every word of the query must occur somewhere ("duitse tank" style queries need not be exact).
function sysMatch(q) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return (s) => !words.length || words.every((w) => sysHaystack(s).includes(w));
}

function renderSystemsPage() {
  if (!state.systems) return;
  if (state.system) return renderSystemDetail();
  $("#sys-list-view").hidden = false; $("#sys-detail").hidden = true;
  const d = state.data, S = state.systems;
  const confWith = d.conflicts.filter((c) => S.systems.some((s) => s.conflicts.includes(c.key)));
  // Default: the whole catalogue. The conflict chips are an optional filter on top of it.
  const cur = d.conflicts.find((c) => c.key === state.sysConflict);
  const hits = S.systems.filter(sysMatch(state.sysQ));
  if (state.sysConflict && !cur) state.sysConflict = null;
  $("#sys-conflicts").innerHTML = `<span class="filter-label muted small">${t("sys_filter")}</span>` +
    [`<a class="chip ${!state.sysConflict ? "on" : ""}" href="#systemen">${t("sys_all")}<small>${hits.length}</small></a>`,
    ...confWith.filter((c) => !state.sysQ.trim() || c.key === state.sysConflict || hits.some((s) => s.conflicts.includes(c.key))).map((c) => `<a class="chip ${state.sysConflict === c.key ? "on" : ""}" href="#systemen/c=${esc(c.key)}">${esc(c.name[state.lang])}<small>${hits.filter((s) => s.conflicts.includes(c.key)).length}</small></a>`)].join("") +
    (cur ? `<p class="sys-filter-note small"><b>${esc(t("sys_in_conf", S.systems.filter((s) => s.conflicts.includes(cur.key)).length, cur.name[state.lang]))}</b> · <a class="link-btn" href="#systemen">${t("sys_clear")}</a></p>` : "");
  const list = hits.filter((s) => !state.sysConflict || s.conflicts.includes(state.sysConflict));
  const q = state.sysQ.trim();
  $("#sys-count").innerHTML = q ? `${esc(t("sys_found", list.length, S.systems.length))} · <button type="button" class="link-btn" id="sys-q-clear">${t("sys_q_clear")}</button>` : "";
  let html = "";
  for (const [g, gv] of Object.entries(S.groups)) {
    const inG = list.filter((s) => gv.subs[s.sub]);
    if (!inG.length) continue;
    html += `<section class="sys-group"><h2>${esc(gv[state.lang])}</h2>`;
    for (const [sub, sv] of Object.entries(gv.subs)) {
      const inS = inG.filter((s) => s.sub === sub);
      if (!inS.length) continue;
      html += `<h3 class="sub-h">${esc(sv[state.lang])}</h3><div class="sys-grid">` + inS.map((s) => `
        <a class="sys-tile" href="#systeem/${esc(s.id)}">
          <div class="sys-img">${s.image?.thumb ? `<img src="${esc(safeUrl(s.image.thumb))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : placeholder(s)}</div>
          <div class="sys-body">
            <div class="sys-name">${flag(s.origin)}<span>${esc(s.name)}</span></div>
            ${s.detail ? `<div class="muted small">${esc(s.detail["type_" + state.lang] || "")}</div>` : ""}
            ${Object.keys(s.used_in).length ? `<div class="sys-users"><span class="muted small">${t("used_by")}</span> ${sideFlags(s, state.sysConflict)}</div>` : ""}
            ${s.articles.length ? `<div class="muted small">${t("articles", s.articles.length)}</div>` : ""}
          </div>
        </a>`).join("") + `</div>`;
    }
    html += `</section>`;
  }
  $("#sys-groups").innerHTML = html || `<p class="empty">${t("no_systems")}</p>`;
}

function renderSystemDetail() {
  const s = state.systems.systems.find((x) => x.id === state.system);
  $("#sys-list-view").hidden = true; $("#sys-detail").hidden = false;
  if (!s) { $("#sys-detail").innerHTML = `<a class="link-btn" href="#systemen">${t("back_systems")}</a><p class="empty">${t("no_systems")}</p>`; return; }
  const L = state.lang, D = s.detail;
  const confs = state.data.conflicts.filter((c) => s.conflicts.includes(c.key));
  const ids = byId();
  const arts = s.articles.map((id) => ids[id]).filter(Boolean);
  const img = s.image || D?.image;
  const wd = s.wd || {};
  const ops = [...(D?.operators || [])];
  for (const o of wd.operators || []) {  // Wikidata adds operators the article summary missed
    if (!ops.some((x) => x.iso2 === o.iso2)) ops.push({ iso2: o.iso2, quantity: null, year: null, status: o.former ? "former" : "current", wd: true });
  }
  const opHtml = (list) => `<div class="ops">${list.map((o) => `<a class="op" href="#land/${esc(o.iso2)}">${flag(o.iso2, countryName(o.iso2))}<span class="op-q">${o.quantity ? esc(o.quantity) : o.wd ? "·" : "?"}${o.year ? ` <span class="muted">(${esc(o.year)})</span>` : ""}</span></a>`).join("")}</div>`;
  const wdRows = ["service_entry", "produced", "mass", "length", "wingspan", "speed", "range"].filter((k) => wd[k]).map((k) => [t("wd_" + k), wd[k]]);
  if (wd.manufacturer && !D?.manufacturer) wdRows.unshift([t("wd_manufacturer"), wd.manufacturer.join(", ")]);
  const groups = {};
  (D?.subsystems || []).forEach((x) => (groups[x.group] = groups[x.group] || []).push(x));
  $("#sys-detail").innerHTML = `
    <a class="link-btn" href="${state.sysConflict ? `#systemen/c=${esc(state.sysConflict)}` : "#systemen"}">${t("back_systems")}</a>
    <div class="sys-detail">
      <div class="sys-left">
        <div class="sys-photo">${img?.thumb ? `<img src="${esc(safeUrl(img.thumb))}" alt="${esc(s.name)}" referrerpolicy="no-referrer">` : placeholder(s)}</div>
        ${img ? `<p class="credit">${t("photo")}: ${esc(img.artist || "Wikimedia Commons")} · ${img.license_url ? `<a href="${esc(safeUrl(img.license_url))}" target="_blank" rel="noopener">${esc(img.license)}</a>` : esc(img.license)} · <a href="${esc(safeUrl(img.page))}" target="_blank" rel="noopener">Wikimedia Commons</a></p>` : ""}
        ${D?.specs?.length ? `<h3>${t("specs")}</h3><table class="stats specs"><tbody>${D.specs.map((x) => `<tr><td>${esc(x["label_" + L])}</td><td>${esc(x.value)}</td></tr>`).join("")}</tbody></table>` : ""}
        ${wdRows.length ? `<h3>${t("wd_facts")}</h3><table class="stats specs"><tbody>${wdRows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
          <p class="src"><a href="https://www.wikidata.org/wiki/${esc(wd.qid)}" target="_blank" rel="noopener">Wikidata ${esc(wd.qid)} ↗</a> (CC0)</p>` : ""}
      </div>
      <div class="sys-right">
        <h1>${esc(s.name)}</h1>
        <div class="facts-row">
          <span><span class="k">${t("origin")}</span> ${flag(s.origin)} ${esc(countryName(s.origin))}</span>
          ${D?.manufacturer ? `<span><span class="k">${t("manufacturer")}</span> ${esc(D.manufacturer)}</span>` : ""}
          ${D?.in_service ? `<span><span class="k">${t("in_service")}</span> ${esc(D.in_service)}</span>` : ""}
        </div>
        ${D ? `
          <p class="muted">${esc(D["type_" + L] || "")}</p>
          <h3>${t("role")}</h3><p>${esc(D["role_" + L])}</p>
          ${Object.keys(groups).length ? `<h3>${t("subsystems")}</h3><div class="subs">${Object.entries(groups).map(([g, xs]) => `<div class="sub-grp"><h4>${t("grp_" + g)}</h4><div class="sub-items">${xs.map((x) => `<div class="sub-item">
            <b>${esc(x.name)}</b>
            ${x["desc_" + L] ? `<p>${esc(x["desc_" + L])}</p>` : ""}
            ${(x.details || []).length ? `<dl>${x.details.map((d) => `<dt>${esc(d["label_" + L] || d.label_en)}</dt><dd>${esc(d.value)}</dd>`).join("")}</dl>` : ""}
          </div>`).join("")}</div></div>`).join("")}</div>` : ""}
          <div class="sw-cols">
            <div><h3 class="good">${t("strengths")}</h3><ul>${(D["strengths_" + L] || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
            <div><h3 class="bad">${t("weaknesses")}</h3><ul>${(D["weaknesses_" + L] || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
          </div>
          ${ops.length ? `<h3>${t("operators")}</h3>${opHtml(ops.filter((o) => o.status !== "former" && o.status !== "ordered"))}
            ${ops.some((o) => o.status === "ordered") ? `<h4 class="muted">${t("ordered")}</h4>${opHtml(ops.filter((o) => o.status === "ordered"))}` : ""}
            ${ops.some((o) => o.status === "former") ? `<h4 class="muted">${t("former")}</h4>${opHtml(ops.filter((o) => o.status === "former"))}` : ""}
            <p class="small muted">${t("quantity_note")}${ops.some((o) => o.wd) ? " " + t("wd_op_note") : ""}</p>` : ""}
          <p class="small muted">${t("card_source")} <a href="${esc(safeUrl(D.wiki_url))}" target="_blank" rel="noopener">Wikipedia ↗</a></p>
        ` : `<p class="muted">${t("no_detail")}</p>`}
        ${confs.length ? `<h3>${t("in_conflicts")}</h3><div class="chips-row">${confs.map((c) => `<a class="chip" href="#c=${esc(c.key)}"><i class="dot ${esc(c.level)}"></i>${esc(c.name[L])} ${(s.used_in[c.key] || []).map((iso) => flag(iso)).join("")}</a>`).join("")}</div>` : ""}
        ${arts.length ? `<h3>${t("recent_news")}</h3><ul class="art-list">${arts.slice(0, 6).map((it) => `<li><a href="${esc(safeUrl(it.link))}" target="_blank" rel="noopener">${esc(title(it))}</a> <span class="muted small">${esc(it.source)} · ${ago(it.published)}</span></li>`).join("")}</ul>` : ""}
      </div>
    </div>`;
}

/* --------------------------------------------------------------- events */
document.querySelectorAll(".lang button").forEach((b) => b.addEventListener("click", () => {
  state.lang = b.dataset.lang; localStorage.setItem("lang", state.lang); renderStatic(); route();
}));
$("#conf-reset").addEventListener("click", () => go(state.mode === "general" ? "#algemeen" : "#"));
$("#search").addEventListener("input", (e) => { state.q = e.target.value; state.shown = PAGE; renderNews(); });
$("#sys-search").addEventListener("input", (e) => { state.sysQ = e.target.value; renderSystemsPage(); });
$("#sys-search").addEventListener("keydown", (e) => { if (e.key === "Escape" && e.target.value) { e.target.value = ""; state.sysQ = ""; renderSystemsPage(); } });
$("#sys-list-view").addEventListener("click", (e) => {
  if (!e.target.closest("#sys-q-clear")) return;
  $("#sys-search").value = ""; state.sysQ = ""; renderSystemsPage(); $("#sys-search").focus();
});
$("#more").addEventListener("click", () => { state.shown += PAGE; renderNews(); });
$("#filters").addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (b) { state.cat = b.dataset.cat; state.shown = PAGE; renderFilters(); renderNews(); } });
$("#news").addEventListener("click", (e) => { const b = e.target.closest(".tag[data-cat]"); if (b) { state.cat = b.dataset.cat; state.shown = PAGE; renderFilters(); renderNews(); } });
window.addEventListener("hashchange", route);

/* ---- "Active conflicts" bar: click (or tap / Enter) opens and closes it */
function cbarSet(open) {
  state.cbar.open = open;
  $("#cbar").classList.toggle("open", open);
  $("#cbar-head").setAttribute("aria-expanded", String(open));
}
function cbarClick(e) {
  const lv = e.target.closest("[data-level]");
  if (lv) { state.cbar.level = state.cbar.level === lv.dataset.level ? null : lv.dataset.level; renderConflictList(); cbarSet(true); return; }
  cbarSet(!state.cbar.open);
}
$("#cbar-head").addEventListener("click", cbarClick);
$("#cbar-head").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cbarClick(e); } });
$("#conflict-list").addEventListener("click", (e) => { if (e.target.closest("a.conf")) cbarSet(false); });
cbarSet(false);

/* scroll hint: a fade + "scroll for more" at the bottom while a column has more content below */
function updateScrollHints() {
  document.querySelectorAll(".scroll-box").forEach((box) => {
    const el = box.firstElementChild;
    box.classList.toggle("more-below", el.scrollHeight - el.scrollTop - el.clientHeight > 6);
  });
}
document.querySelectorAll(".scroll-box > :first-child").forEach((el) => el.addEventListener("scroll", updateScrollHints, { passive: true }));
window.addEventListener("resize", updateScrollHints);
$("#field").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pm]"); if (!b) return;
  const box = $(`#pm-${b.dataset.pm}`); box.classList.toggle("blurred");
  b.textContent = box.classList.contains("blurred") ? t("show_media") : t("hide_media");
});
$("#arch-list").addEventListener("click", (e) => {
  const b = e.target.closest("[data-arch]"); if (!b) return;
  state.arch.open = state.arch.open === b.dataset.arch ? null : b.dataset.arch;
  renderArchiveList();
});

renderStatic();
initMap();
// Wait for the scripts after this one too (general.js, countries.js …): they add labels such as the
// Conflict | Algemeen switch. A cached news.json can otherwise arrive first and leave raw keys on screen.
const scriptsLoaded = new Promise((ok) => document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", ok, { once: true }) : ok());
Promise.all([
  fetch("data/news.json", { cache: "no-cache" }).then((r) => r.json()),
  fetch("data/systems.json", { cache: "no-cache" }).then((r) => r.json()).catch(() => null),
  scriptsLoaded,
]).then(([d, s]) => { state.data = d; state.systems = s; renderStatic(); route(); })
  .catch(() => { $("#conf-news").innerHTML = `<p class="empty">${t("loadError")}</p>`; });
