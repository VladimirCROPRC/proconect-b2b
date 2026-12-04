// Source: FITT138910.xlsx, Services!A4:F10. Only the seven main service packages.
// Supplementary services and example ticket quantities are not package defaults.
export const orangeServicePackages = [
  {
    "code": "SP1 FO",
    "label": "Reparații în locație (ODF / patch)",
    "itemNumber": 3,
    "sourceRow": 4,
    "name": "Adv. Corrective Maint.(FO)",
    "unit": "intervention",
    "description": "Complete services On-site repairs only (ODF, patch); all services included, except those considered as Specific Works (listed under); The Specific Works items (10-23) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation."
  },
  {
    "code": "SP2 FOA",
    "label": "Aerian, fără cablu nou",
    "itemNumber": 4,
    "sourceRow": 5,
    "name": "Adv. Corrective Maint.(FO)",
    "unit": "intervention",
    "description": "Complete services Aerial repairs (no new cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (10-23) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation."
  },
  {
    "code": "SP3 FOA",
    "label": "Aerian, cablu nou sub 200 m",
    "itemNumber": 5,
    "sourceRow": 6,
    "name": "Adv. Corrective Maint.(FO)",
    "unit": "intervention",
    "description": "Complete services Aerial repairs (<200m new cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (10-23) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation."
  },
  {
    "code": "CR4 FOA",
    "label": "Aerian, cablu nou peste 200 m",
    "itemNumber": 6,
    "sourceRow": 7,
    "name": "Adv. Corrective Maint.(FO)",
    "unit": "intervention",
    "description": "Complete services Aerial, Capital repairs (>200m new cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (10-23) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation."
  },
  {
    "code": "SP5 FOU",
    "label": "Subteran, cablu până la 100 m",
    "itemNumber": 7,
    "sourceRow": 8,
    "name": "Adv. Corrective Maint.(FO)",
    "unit": "intervention",
    "description": "Complete services Underground repairs (up to max 100m cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (10-23) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation."
  },
  {
    "code": "CR6 FOU",
    "label": "Subteran, cablu nou 100–300 m",
    "itemNumber": 8,
    "sourceRow": 9,
    "name": "Adv. Corrective Maint.(FO)",
    "unit": "intervention",
    "description": "Complete services Underground, Capital repairs (100m to 300m new cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (10-23) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation."
  },
  {
    "code": "CR7 FOU",
    "label": "Subteran, cablu nou peste 300 m",
    "itemNumber": 9,
    "sourceRow": 10,
    "name": "Adv. Corrective Maint.(FO)",
    "unit": "intervention",
    "description": "Complete services Underground, Capital repairs (>300m cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (10-23) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation."
  }
] as const;

// Tariff source: Book4.xlsx, Sheet1!A1:G22. Currency EUR, confirmed by user.
export const orangeTariffs = [
  {
    "code": "ORANGE-2",
    "itemNumber": 2,
    "label": "Inspecție infrastructură fibră optică",
    "description": "Optical fiber infrastructure inspection. Service and transport to be condiered together with Preventive Maint Item and any of the Corrective Maintenance Corrective items (SP1 FOA to SP7 FOU). Scope is covering 20% yearly of Aerial park, visual inspection performed during the Preventive Maint and/or Corrective maintenance intervention and for the Underground park, visual inspection performed during the Preventive and/or Corrective maintenance intervention 1k (on the left/right from the intervention point),  as per SoW & Technical Specifications",
    "unit": "per km",
    "unitPrice": 19.0
  },
  {
    "code": "SP1 FO",
    "itemNumber": 3,
    "label": "SP1 FO",
    "description": "Complete services On-site repairs only (ODF, patch); all services included, except those considered as Specific Works (listed under); The Specific Works items (8-21) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation. ",
    "unit": "intervention",
    "unitPrice": 277.0
  },
  {
    "code": "SP2 FOA",
    "itemNumber": 4,
    "label": "SP2 FOA",
    "description": "Complete services Aerial repairs (no new cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (8-21) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation. ",
    "unit": "intervention",
    "unitPrice": 333.0
  },
  {
    "code": "SP3 FOA",
    "itemNumber": 5,
    "label": "SP3 FOA",
    "description": "Complete services Aerial repairs (<200m new cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (8-21) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation. ",
    "unit": "intervention",
    "unitPrice": 351.0
  },
  {
    "code": "SP4 FOA",
    "itemNumber": 6,
    "label": "SP4 FOA",
    "description": "Complete services Aerial repairs (>200m new cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (8-21) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation. ",
    "unit": "intervention",
    "unitPrice": 389.0
  },
  {
    "code": "SP5 FOU",
    "itemNumber": 7,
    "label": "SP5 FOU",
    "description": "Complete services Underground repairs (up to max 100m cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (8-21) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation. ",
    "unit": "intervention",
    "unitPrice": 712.0
  },
  {
    "code": "SP6 FOU",
    "itemNumber": 8,
    "label": "SP6 FOU",
    "description": "Complete services Underground repairs (100m to 300m new cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (8-21) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation. ",
    "unit": "intervention",
    "unitPrice": 779.0
  },
  {
    "code": "SP7 FOU",
    "itemNumber": 9,
    "label": "SP7 FOU",
    "description": "Complete services Underground repairs (>300m cable required); all services included, except those considered as Specific Works (listed under); The Specific Works items (8-21) will be used in the BoQ on top of Service Package (1-7) if required.\nGeneral requirements applicable to all Service Packages (SP 1 to 7), depending to the infrastructure caracteristics (on site intervention, aerial or underground): fault identification (including required digging), cable installation and preparation, all fibers splicing, closure box - closing, sealing, installation-, handhole installation (including handhole required digging), transport, tests, measurements intervention report, material BoQ, inventory database updates. The other Specific Works will be used in the BoQ seprately if necessary. Only final remediation will be considered for Service Package ticket validation. ",
    "unit": "intervention",
    "unitPrice": 902.0
  },
  {
    "code": "ORANGE-10",
    "itemNumber": 10,
    "label": "Forare orizontala dirijata (servicii complete, transport, consumabile) ",
    "description": "Forare orizontala dirijata (servicii complete, transport, consumabile) ; Guided horizontal drilling (full services + transport);  incl. transport, consumables",
    "unit": "m",
    "unitPrice": 44.0
  },
  {
    "code": "ORANGE-11",
    "itemNumber": 11,
    "label": "Forare orizontala nedirijata (servicii complete, transport, consumabile)",
    "description": "Forare orizontala nedirijata (servicii complete, transport, consumabile); Unguided horizontal drilling (full services + transport);  incl. transport, consumables",
    "unit": "m",
    "unitPrice": 40.0
  },
  {
    "code": "ORANGE-12",
    "itemNumber": 12,
    "label": "Inlocuire stalp de lemn/compozit incl preluarea stalpului existent (servicii complete, transport, consumabile)",
    "description": "Inlocuire stalp de lemn/compozit incl preluarea stalpului existent (servicii complete, transport, consumabile); Replacement of wooden / composite pole incl. removal of existing pole (full services + transport);  incl. transport, consumables",
    "unit": "pcs",
    "unitPrice": 95.0
  },
  {
    "code": "ORANGE-13",
    "itemNumber": 13,
    "label": "Instalare stalp (metalic sau de beton)  in fundatie turnata (servicii complete, transport, consumabile)",
    "description": "Instalare stalp (metalic sau de beton)  in fundatie turnata (servicii complete, transport, consumabile); Pole installation (metal or concrete) in cast foundation (complete services;  transport, consumables)",
    "unit": "pcs",
    "unitPrice": 283.0
  },
  {
    "code": "ORANGE-14",
    "itemNumber": 14,
    "label": "Instalare stalp de lemn/compozit/montare adaos de lemn(servicii complete, transport, consumabile)",
    "description": "Instalare stalp de lemn/compozit/montare adaos de lemn(servicii complete, transport, consumabile); Installation of wooden pole / composite / additional wood mouning (complete services;  transport, consumables)",
    "unit": "pcs",
    "unitPrice": 127.0
  },
  {
    "code": "ORANGE-15",
    "itemNumber": 15,
    "label": "Demontare stalp lemn (servicii complete, transport, consumabile)",
    "description": "Demontare stalp lemn (servicii complete, transport, consumabile); Wooden pole dismantling (complete services;  transport, consumables)",
    "unit": "pcs",
    "unitPrice": 109.0
  },
  {
    "code": "ORANGE-16",
    "itemNumber": 16,
    "label": "Demontare stalp metalic sau de beton, inclusiv demolare soclu,  (complete services",
    "description": "Demontare stalp metalic sau de beton, inclusiv demolare soclu,  (complete services;  transport, consumables); Metal or concrete pole dismantling, including foundation removal, (complete services;  transport, consumables)",
    "unit": "pcs",
    "unitPrice": 55.0
  },
  {
    "code": "ORANGE-17",
    "itemNumber": 17,
    "label": "Sant pentru instalare tevi direct in pamant (servicii complete, transport, consumabile)",
    "description": "Sant pentru instalare tevi direct in pamant (servicii complete, transport, consumabile); Ditch for installing pipes underground (complete services;  transport, consumables)",
    "unit": "m",
    "unitPrice": 11.0
  },
  {
    "code": "ORANGE-18",
    "itemNumber": 18,
    "label": "Sapatura in stanca cu ciocan pneumatic si unelte de mana (servicii complete, transport, consumabile)",
    "description": "Sapatura in stanca cu ciocan pneumatic si unelte de mana (servicii complete, transport, consumabile); Rock digging with a pneumatic hammer and hand tools (complete services;  transport, consumables)",
    "unit": "m3",
    "unitPrice": 122.0
  },
  {
    "code": "ORANGE-19",
    "itemNumber": 19,
    "label": "Spargere beton (servicii complete, transport, consumabile)",
    "description": "Spargere beton (servicii complete, transport, consumabile); Concrete breakage (complete services;  transport, consumables)",
    "unit": "m3",
    "unitPrice": 19.0
  },
  {
    "code": "ORANGE-20",
    "itemNumber": 20,
    "label": "Refacere trecere aeriana tip A.P. cu o teava OL (manopera) (servicii complete, transport, consumabile)",
    "description": "Refacere trecere aeriana tip A.P. cu o teava OL (manopera) (servicii complete, transport, consumabile); Restoration of aerian crossing  A.P. type  with 1 OL pipe (labor) (complete services;  transport, consumables)",
    "unit": "m",
    "unitPrice": 35.0
  },
  {
    "code": "ORANGE-21",
    "itemNumber": 21,
    "label": "Refacere trecere aeriana tip A.P. cu 2 tevi OL (manopera) (servicii complete, transport, consumabile)",
    "description": "Refacere trecere aeriana tip A.P. cu 2 tevi OL (manopera) (servicii complete, transport, consumabile); Restoration of aerian crossing A.P. type with 2 OL pipes (labor) (complete services;  transport, consumables)",
    "unit": "m",
    "unitPrice": 44.0
  },
  {
    "code": "ORANGE-22",
    "itemNumber": 22,
    "label": "Refacere imbracaminte asfaltica (manopera)(servicii complete, transport, consumabile)",
    "description": "Refacere imbracaminte asfaltica (manopera)(servicii complete, transport, consumabile); Asphalt coatings (labor) (complete services;  transport, consumables)",
    "unit": "mp",
    "unitPrice": 64.0
  },
  {
    "code": "ORANGE-23",
    "itemNumber": 23,
    "label": "Refaceri pavaje trotuar, alei pietonale (manopera)(servicii complete, transport, consumabile)",
    "description": "Refaceri pavaje trotuar, alei pietonale (manopera)(servicii complete, transport, consumabile); Restoration of pavements, pedestrian alleys (labor) (complete services;  transport, consumables)",
    "unit": "mp",
    "unitPrice": 38.0
  }
] as const;

export const orangeAdditionalServices = orangeTariffs.filter(item => !item.code.startsWith("SP"));
export const orangeTariffVersion = "orange-eur-2026-12-04";
export function orangeTariff(code: string) {
  const canonical = code.replace(/^CR([467]) /, "SP$1 ");
  return orangeTariffs.find(item => item.code === canonical);
}
export type OrangeExtra = { code: string; quantity: number };
export function normalizeOrangeExtras(value: unknown): OrangeExtra[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > orangeAdditionalServices.length) return null;
  const seen = new Set<string>(); const result: OrangeExtra[] = [];
  for (const row of value) {
    if (!row || typeof row !== "object" || typeof row.code !== "string" || seen.has(row.code)
      || !orangeAdditionalServices.some(item => item.code === row.code) || typeof row.quantity !== "number"
      || !Number.isFinite(row.quantity) || row.quantity <= 0 || row.quantity > 1e7) return null;
    seen.add(row.code); result.push({ code: row.code, quantity: row.quantity });
  }
  return result;
}
export function orangeTicketTotal(code: string, extras: readonly OrangeExtra[] = []) {
  return (orangeTariff(code)?.unitPrice ?? 0) + extras.reduce((sum, row) => sum + (orangeTariff(row.code)?.unitPrice ?? 0) * row.quantity, 0);
}
